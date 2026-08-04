import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { reconstructPipeline, PipelineError } from "../../src/pipeline/index.js";
import { cleanup } from "../../src/cleanup/index.js";
import { TrimError } from "../../src/trim/index.js";
import { srgbToLinear } from "../../src/color/index.js";
import { loadImage } from "../../src/io/index.js";
import { exportPng } from "../../src/export/index.js";
import { BackgroundMismatchError } from "../../src/validation/index.js";

const WHITE_BACKGROUND: readonly [number, number, number] = [1, 1, 1];
const BLACK_BACKGROUND: readonly [number, number, number] = [0, 0, 0];

function buildReferenceRgba(width: number, height: number): Uint8Array {
  const data = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const centerX = width / 2;
      const centerY = height / 2;
      const distance = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
      const maxDistance = Math.sqrt(centerX ** 2 + centerY ** 2);
      const alpha = Math.max(0, 1 - distance / maxDistance);

      data[index] = 220;
      data[index + 1] = 40;
      data[index + 2] = 60;
      data[index + 3] = Math.round(alpha * 255);
    }
  }

  return data;
}

/**
 * Build a reference with a transparent border and an opaque interior.
 *
 * Used for tests that enable background validation, because the validation
 * samples the image border and expects it to match the declared background.
 */
function buildReferenceRgbaWithClearBorder(
  width: number,
  height: number,
  borderWidth: number,
): Uint8Array {
  const data = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const onBorder =
        x < borderWidth || x >= width - borderWidth || y < borderWidth || y >= height - borderWidth;

      data[index] = 220;
      data[index + 1] = 40;
      data[index + 2] = 60;
      data[index + 3] = onBorder ? 0 : 255;
    }
  }

  return data;
}

function composeObservation(
  referenceRgba: Uint8Array,
  width: number,
  height: number,
  backgroundSrgb: readonly [number, number, number],
) {
  const referenceImage = {
    width,
    height,
    channels: 4,
    format: "rgba8" as const,
    data: referenceRgba,
    path: "",
  };
  const referenceLinear = srgbToLinear(referenceImage);

  const backgroundLinear = srgbToLinear({
    width: 1,
    height: 1,
    channels: 4,
    format: "rgba8" as const,
    data: new Uint8Array([backgroundSrgb[0], backgroundSrgb[1], backgroundSrgb[2], 255]),
    path: "",
  });

  const linearData = new Float32Array(width * height * 4);

  for (let i = 0; i < width * height; i += 1) {
    const alpha = referenceLinear.data[i * 4 + 3];
    const red = referenceLinear.data[i * 4];
    const green = referenceLinear.data[i * 4 + 1];
    const blue = referenceLinear.data[i * 4 + 2];
    const oneMinusAlpha = 1 - alpha;

    linearData[i * 4] = alpha * red + oneMinusAlpha * backgroundLinear.data[0];
    linearData[i * 4 + 1] = alpha * green + oneMinusAlpha * backgroundLinear.data[1];
    linearData[i * 4 + 2] = alpha * blue + oneMinusAlpha * backgroundLinear.data[2];
    linearData[i * 4 + 3] = 1;
  }

  return {
    width,
    height,
    channels: 4,
    format: "linear-rgba8" as const,
    data: linearData,
    path: "",
  };
}

async function writePng(imageData: {
  width: number;
  height: number;
  data: Float32Array;
  path: string;
}): Promise<string> {
  const outputData = new Uint8Array(imageData.width * imageData.height * 4);
  const maxChannel = imageData.width * imageData.height * 4;

  for (let i = 0; i < maxChannel; i += 1) {
    const value = imageData.data[i];
    outputData[i] = Math.max(0, Math.min(255, Math.round(value * 255)));
  }

  const path = imageData.path;
  await sharp(outputData, {
    raw: { width: imageData.width, height: imageData.height, channels: 4 },
  })
    .png()
    .toFile(path);
  return path;
}

describe("reconstructPipeline", () => {
  let tempDir: string;

  beforeAll(async () => {
    tempDir = await mkdir(join(tmpdir(), "alphaforge-pipeline-"), { recursive: true });
  });

  afterAll(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it("runs the full pipeline and returns alpha and foreground", async () => {
    const width = 16;
    const height = 16;
    const referenceRgba = buildReferenceRgba(width, height);

    const whiteObservation = composeObservation(referenceRgba, width, height, [255, 255, 255]);
    const blackObservation = composeObservation(referenceRgba, width, height, [0, 0, 0]);

    const whitePath = await writePng({ ...whiteObservation, path: join(tempDir, "white.png") });
    const blackPath = await writePng({ ...blackObservation, path: join(tempDir, "black.png") });

    const result = await reconstructPipeline({
      observationAPath: whitePath,
      observationBPath: blackPath,
      backgroundA: WHITE_BACKGROUND,
      backgroundB: BLACK_BACKGROUND,
    });

    expect(result.alpha.width).toBe(width);
    expect(result.alpha.height).toBe(height);
    expect(result.alpha.channels).toBe(1);
    expect(result.alpha.format).toBe("alpha");

    expect(result.foreground.width).toBe(width);
    expect(result.foreground.height).toBe(height);
    expect(result.foreground.channels).toBe(3);
    expect(result.foreground.format).toBe("linear-rgb");
  });

  it("applies cleanup when configured", async () => {
    const width = 8;
    const height = 8;
    const referenceRgba = buildReferenceRgba(width, height);

    const whiteObservation = composeObservation(referenceRgba, width, height, [255, 255, 255]);
    const blackObservation = composeObservation(referenceRgba, width, height, [0, 0, 0]);

    const whitePath = await writePng({
      ...whiteObservation,
      path: join(tempDir, "cleanup-white.png"),
    });
    const blackPath = await writePng({
      ...blackObservation,
      path: join(tempDir, "cleanup-black.png"),
    });

    const result = await reconstructPipeline({
      observationAPath: whitePath,
      observationBPath: blackPath,
      backgroundA: WHITE_BACKGROUND,
      backgroundB: BLACK_BACKGROUND,
      cleanup: {
        threshold: { alphaLow: 0.05, alphaHigh: 0.95 },
      },
    });

    expect(result.alpha.width).toBe(width);
    expect(result.alpha.height).toBe(height);
    expect(result.foreground.width).toBe(width);
    expect(result.foreground.height).toBe(height);
  });

  it("produces deterministic results for identical inputs", async () => {
    const width = 8;
    const height = 8;
    const referenceRgba = buildReferenceRgba(width, height);

    const whiteObservation = composeObservation(referenceRgba, width, height, [255, 255, 255]);
    const blackObservation = composeObservation(referenceRgba, width, height, [0, 0, 0]);

    const whitePath = await writePng({
      ...whiteObservation,
      path: join(tempDir, "deterministic-white.png"),
    });
    const blackPath = await writePng({
      ...blackObservation,
      path: join(tempDir, "deterministic-black.png"),
    });

    const options = {
      observationAPath: whitePath,
      observationBPath: blackPath,
      backgroundA: WHITE_BACKGROUND,
      backgroundB: BLACK_BACKGROUND,
    };

    const resultA = await reconstructPipeline(options);
    const resultB = await reconstructPipeline(options);

    expect(resultA.alpha.data).toEqual(resultB.alpha.data);
    expect(resultA.foreground.data).toEqual(resultB.foreground.data);
  });

  it("throws PipelineError when an observation file is missing", async () => {
    await expect(
      reconstructPipeline({
        observationAPath: join(tempDir, "missing.png"),
        observationBPath: join(tempDir, "missing.png"),
        backgroundA: WHITE_BACKGROUND,
        backgroundB: BLACK_BACKGROUND,
      }),
    ).rejects.toThrow(PipelineError);
  });

  it("throws PipelineError when observations have mismatched dimensions", async () => {
    const smallRgba = buildReferenceRgba(8, 8);
    const largeRgba = buildReferenceRgba(16, 16);

    const smallWhite = composeObservation(smallRgba, 8, 8, [255, 255, 255]);
    const largeBlack = composeObservation(largeRgba, 16, 16, [0, 0, 0]);

    const smallPath = await writePng({ ...smallWhite, path: join(tempDir, "small.png") });
    const largePath = await writePng({ ...largeBlack, path: join(tempDir, "large.png") });

    await expect(
      reconstructPipeline({
        observationAPath: smallPath,
        observationBPath: largePath,
        backgroundA: WHITE_BACKGROUND,
        backgroundB: BLACK_BACKGROUND,
      }),
    ).rejects.toThrow(PipelineError);
  });

  it("does not mutate the loaded image data", async () => {
    const width = 8;
    const height = 8;
    const referenceRgba = buildReferenceRgba(width, height);

    const whiteObservation = composeObservation(referenceRgba, width, height, [255, 255, 255]);
    const blackObservation = composeObservation(referenceRgba, width, height, [0, 0, 0]);

    const whitePath = await writePng({
      ...whiteObservation,
      path: join(tempDir, "immutable-white.png"),
    });
    const blackPath = await writePng({
      ...blackObservation,
      path: join(tempDir, "immutable-black.png"),
    });

    const imageA = await loadImage(whitePath);
    const imageB = await loadImage(blackPath);
    const originalA = new Uint8Array(imageA.data);
    const originalB = new Uint8Array(imageB.data);

    await reconstructPipeline({
      observationAPath: whitePath,
      observationBPath: blackPath,
      backgroundA: WHITE_BACKGROUND,
      backgroundB: BLACK_BACKGROUND,
    });

    const loadedA = await loadImage(whitePath);
    const loadedB = await loadImage(blackPath);

    expect(loadedA.data).toEqual(originalA);
    expect(loadedB.data).toEqual(originalB);
  });

  it("is invariant to swapping observations and backgrounds", async () => {
    const width = 16;
    const height = 16;
    const referenceRgba = buildReferenceRgba(width, height);

    const whiteObservation = composeObservation(referenceRgba, width, height, [255, 255, 255]);
    const blackObservation = composeObservation(referenceRgba, width, height, [0, 0, 0]);

    const whitePath = await writePng({
      ...whiteObservation,
      path: join(tempDir, "swap-white.png"),
    });
    const blackPath = await writePng({
      ...blackObservation,
      path: join(tempDir, "swap-black.png"),
    });

    const resultA = await reconstructPipeline({
      observationAPath: whitePath,
      observationBPath: blackPath,
      backgroundA: WHITE_BACKGROUND,
      backgroundB: BLACK_BACKGROUND,
    });

    const resultB = await reconstructPipeline({
      observationAPath: blackPath,
      observationBPath: whitePath,
      backgroundA: BLACK_BACKGROUND,
      backgroundB: WHITE_BACKGROUND,
    });

    expect(resultA.alpha.data).toEqual(resultB.alpha.data);
    expect(resultA.foreground.data).toEqual(resultB.foreground.data);

    const exportPathA = join(tempDir, "swap-result-a.png");
    const exportPathB = join(tempDir, "swap-result-b.png");

    await exportPng({ foreground: resultA.foreground, alpha: resultA.alpha, path: exportPathA });
    await exportPng({ foreground: resultB.foreground, alpha: resultB.alpha, path: exportPathB });

    const exportedA = await loadImage(exportPathA);
    const exportedB = await loadImage(exportPathB);

    expect(exportedA.data).toEqual(exportedB.data);
  });

  it("succeeds when background validation is enabled and colors match", async () => {
    const width = 32;
    const height = 32;
    const borderWidth = 4;
    const referenceRgba = buildReferenceRgbaWithClearBorder(width, height, borderWidth);

    const whiteObservation = composeObservation(referenceRgba, width, height, [255, 255, 255]);
    const blackObservation = composeObservation(referenceRgba, width, height, [0, 0, 0]);

    const whitePath = await writePng({
      ...whiteObservation,
      path: join(tempDir, "bg-valid-white.png"),
    });
    const blackPath = await writePng({
      ...blackObservation,
      path: join(tempDir, "bg-valid-black.png"),
    });

    const result = await reconstructPipeline({
      observationAPath: whitePath,
      observationBPath: blackPath,
      backgroundA: WHITE_BACKGROUND,
      backgroundB: BLACK_BACKGROUND,
      backgroundValidation: {
        borderWidth,
      },
    });

    expect(result.alpha.width).toBe(width);
    expect(result.alpha.height).toBe(height);
    expect(result.foreground.width).toBe(width);
    expect(result.foreground.height).toBe(height);
  });

  it("throws BackgroundMismatchError when background validation detects a mismatch", async () => {
    const width = 32;
    const height = 32;
    const borderWidth = 4;
    const referenceRgba = buildReferenceRgbaWithClearBorder(width, height, borderWidth);

    const whiteObservation = composeObservation(referenceRgba, width, height, [128, 128, 128]);
    const blackObservation = composeObservation(referenceRgba, width, height, [0, 0, 0]);

    const whitePath = await writePng({
      ...whiteObservation,
      path: join(tempDir, "bg-mismatch-white.png"),
    });
    const blackPath = await writePng({
      ...blackObservation,
      path: join(tempDir, "bg-mismatch-black.png"),
    });

    await expect(
      reconstructPipeline({
        observationAPath: whitePath,
        observationBPath: blackPath,
        backgroundA: WHITE_BACKGROUND,
        backgroundB: BLACK_BACKGROUND,
        backgroundValidation: {
          borderWidth,
          threshold: 0.01,
        },
      }),
    ).rejects.toThrow(PipelineError);

    try {
      await reconstructPipeline({
        observationAPath: whitePath,
        observationBPath: blackPath,
        backgroundA: WHITE_BACKGROUND,
        backgroundB: BLACK_BACKGROUND,
        backgroundValidation: {
          borderWidth,
          threshold: 0.01,
        },
      });
      expect.fail("Expected pipeline to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(PipelineError);
      const pipelineError = error as PipelineError;
      expect(pipelineError.cause).toBeInstanceOf(BackgroundMismatchError);
    }
  });

  it("does not run background validation when the option is omitted", async () => {
    const width = 32;
    const height = 32;
    const borderWidth = 4;
    const referenceRgba = buildReferenceRgbaWithClearBorder(width, height, borderWidth);

    const whiteObservation = composeObservation(referenceRgba, width, height, [128, 128, 128]);
    const blackObservation = composeObservation(referenceRgba, width, height, [0, 0, 0]);

    const whitePath = await writePng({
      ...whiteObservation,
      path: join(tempDir, "bg-no-validation-white.png"),
    });
    const blackPath = await writePng({
      ...blackObservation,
      path: join(tempDir, "bg-no-validation-black.png"),
    });

    const result = await reconstructPipeline({
      observationAPath: whitePath,
      observationBPath: blackPath,
      backgroundA: WHITE_BACKGROUND,
      backgroundB: BLACK_BACKGROUND,
    });

    expect(result.alpha.width).toBe(width);
    expect(result.alpha.height).toBe(height);
  });

  it("returns original dimensions when trim is omitted", async () => {
    const width = 32;
    const height = 32;
    const borderWidth = 4;
    const referenceRgba = buildReferenceRgbaWithClearBorder(width, height, borderWidth);

    const whiteObservation = composeObservation(referenceRgba, width, height, [255, 255, 255]);
    const blackObservation = composeObservation(referenceRgba, width, height, [0, 0, 0]);

    const whitePath = await writePng({
      ...whiteObservation,
      path: join(tempDir, "trim-default-white.png"),
    });
    const blackPath = await writePng({
      ...blackObservation,
      path: join(tempDir, "trim-default-black.png"),
    });

    const result = await reconstructPipeline({
      observationAPath: whitePath,
      observationBPath: blackPath,
      backgroundA: WHITE_BACKGROUND,
      backgroundB: BLACK_BACKGROUND,
    });

    expect(result.alpha.width).toBe(width);
    expect(result.alpha.height).toBe(height);
    expect(result.foreground.width).toBe(width);
    expect(result.foreground.height).toBe(height);
    expect(result.crop).toBeUndefined();
  });

  it("reduces dimensions when trim is enabled and transparent borders exist", async () => {
    const width = 32;
    const height = 32;
    const borderWidth = 4;
    const referenceRgba = buildReferenceRgbaWithClearBorder(width, height, borderWidth);

    const whiteObservation = composeObservation(referenceRgba, width, height, [255, 255, 255]);
    const blackObservation = composeObservation(referenceRgba, width, height, [0, 0, 0]);

    const whitePath = await writePng({
      ...whiteObservation,
      path: join(tempDir, "trim-active-white.png"),
    });
    const blackPath = await writePng({
      ...blackObservation,
      path: join(tempDir, "trim-active-black.png"),
    });

    const result = await reconstructPipeline({
      observationAPath: whitePath,
      observationBPath: blackPath,
      backgroundA: WHITE_BACKGROUND,
      backgroundB: BLACK_BACKGROUND,
      trim: {},
    });

    const expectedWidth = width - borderWidth * 2;
    const expectedHeight = height - borderWidth * 2;

    expect(result.alpha.width).toBe(expectedWidth);
    expect(result.alpha.height).toBe(expectedHeight);
    expect(result.foreground.width).toBe(expectedWidth);
    expect(result.foreground.height).toBe(expectedHeight);
    expect(result.crop).toEqual({
      x: borderWidth,
      y: borderWidth,
      width: expectedWidth,
      height: expectedHeight,
    });
  });

  it("applies cleanup before trim when both are configured", async () => {
    const width = 32;
    const height = 32;
    const borderWidth = 4;
    const referenceRgba = buildReferenceRgbaWithClearBorder(width, height, borderWidth);

    const whiteObservation = composeObservation(referenceRgba, width, height, [255, 255, 255]);
    const blackObservation = composeObservation(referenceRgba, width, height, [0, 0, 0]);

    const whitePath = await writePng({
      ...whiteObservation,
      path: join(tempDir, "trim-cleanup-white.png"),
    });
    const blackPath = await writePng({
      ...blackObservation,
      path: join(tempDir, "trim-cleanup-black.png"),
    });

    const result = await reconstructPipeline({
      observationAPath: whitePath,
      observationBPath: blackPath,
      backgroundA: WHITE_BACKGROUND,
      backgroundB: BLACK_BACKGROUND,
      cleanup: {
        threshold: { alphaLow: 0.05, alphaHigh: 0.95 },
      },
      trim: {},
    });

    const expectedWidth = width - borderWidth * 2;
    const expectedHeight = height - borderWidth * 2;

    expect(result.alpha.width).toBe(expectedWidth);
    expect(result.alpha.height).toBe(expectedHeight);
    expect(result.foreground.width).toBe(expectedWidth);
    expect(result.foreground.height).toBe(expectedHeight);
    expect(result.crop).toBeDefined();
  });

  it("throws a PipelineError wrapping TrimError when no visible pixels remain", async () => {
    const width = 16;
    const height = 16;
    const referenceRgba = new Uint8Array(width * height * 4).fill(0);

    const whiteObservation = composeObservation(referenceRgba, width, height, [255, 255, 255]);
    const blackObservation = composeObservation(referenceRgba, width, height, [0, 0, 0]);

    const whitePath = await writePng({
      ...whiteObservation,
      path: join(tempDir, "trim-empty-white.png"),
    });
    const blackPath = await writePng({
      ...blackObservation,
      path: join(tempDir, "trim-empty-black.png"),
    });

    await expect(
      reconstructPipeline({
        observationAPath: whitePath,
        observationBPath: blackPath,
        backgroundA: WHITE_BACKGROUND,
        backgroundB: BLACK_BACKGROUND,
        trim: {},
      }),
    ).rejects.toThrow(PipelineError);

    try {
      await reconstructPipeline({
        observationAPath: whitePath,
        observationBPath: blackPath,
        backgroundA: WHITE_BACKGROUND,
        backgroundB: BLACK_BACKGROUND,
        trim: {},
      });
      expect.fail("Expected pipeline to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(PipelineError);
      const pipelineError = error as PipelineError;
      expect(pipelineError.cause).toBeInstanceOf(TrimError);
    }
  });

  it("forwards alphaMedianFilter and colorDecontamination to the cleanup stage", async () => {
    const width = 16;
    const height = 16;
    const referenceRgba = buildReferenceRgba(width, height);

    const whiteObservation = composeObservation(referenceRgba, width, height, [255, 255, 255]);
    const blackObservation = composeObservation(referenceRgba, width, height, [0, 0, 0]);

    const whitePath = await writePng({
      ...whiteObservation,
      path: join(tempDir, "cleanup-passthrough-white.png"),
    });
    const blackPath = await writePng({
      ...blackObservation,
      path: join(tempDir, "cleanup-passthrough-black.png"),
    });

    const baseOptions = {
      observationAPath: whitePath,
      observationBPath: blackPath,
      backgroundA: WHITE_BACKGROUND,
      backgroundB: BLACK_BACKGROUND,
    };

    const base = await reconstructPipeline(baseOptions);

    const cleanupOptions = {
      alphaMedianFilter: { windowSize: 3 },
      colorDecontamination: { background: BLACK_BACKGROUND, strength: 0.5, distanceThreshold: 0.2 },
    };

    const directCleanup = cleanup({
      alpha: base.alpha,
      foreground: base.foreground,
      ...cleanupOptions,
    });

    const viaPipeline = await reconstructPipeline({
      ...baseOptions,
      cleanup: cleanupOptions,
    });

    expect(viaPipeline.alpha.data).toEqual(directCleanup.alpha.data);
    expect(viaPipeline.foreground.data).toEqual(directCleanup.foreground.data);
  });

  it("keeps legacy cleanup stages routed through the cleanup pipeline unchanged", async () => {
    const width = 16;
    const height = 16;
    const referenceRgba = buildReferenceRgba(width, height);

    const whiteObservation = composeObservation(referenceRgba, width, height, [255, 255, 255]);
    const blackObservation = composeObservation(referenceRgba, width, height, [0, 0, 0]);

    const whitePath = await writePng({
      ...whiteObservation,
      path: join(tempDir, "legacy-cleanup-white.png"),
    });
    const blackPath = await writePng({
      ...blackObservation,
      path: join(tempDir, "legacy-cleanup-black.png"),
    });

    const baseOptions = {
      observationAPath: whitePath,
      observationBPath: blackPath,
      backgroundA: WHITE_BACKGROUND,
      backgroundB: BLACK_BACKGROUND,
    };

    const base = await reconstructPipeline(baseOptions);

    const legacyOptions = {
      threshold: { alphaLow: 0.05, alphaHigh: 0.95 },
      noiseRemoval: { maxArtifactSize: 2, connectivity: 4 },
      morphology: { opening: { shape: "disk" as const, radius: 1 } },
    };

    const directCleanup = cleanup({
      alpha: base.alpha,
      foreground: base.foreground,
      ...legacyOptions,
    });

    const viaPipeline = await reconstructPipeline({
      ...baseOptions,
      cleanup: legacyOptions,
    });

    expect(viaPipeline.alpha.data).toEqual(directCleanup.alpha.data);
    expect(viaPipeline.foreground.data).toEqual(directCleanup.foreground.data);
  });

  it("produces identical output when the new cleanup options are omitted", async () => {
    const width = 16;
    const height = 16;
    const referenceRgba = buildReferenceRgba(width, height);

    const whiteObservation = composeObservation(referenceRgba, width, height, [255, 255, 255]);
    const blackObservation = composeObservation(referenceRgba, width, height, [0, 0, 0]);

    const whitePath = await writePng({
      ...whiteObservation,
      path: join(tempDir, "omitted-cleanup-white.png"),
    });
    const blackPath = await writePng({
      ...blackObservation,
      path: join(tempDir, "omitted-cleanup-black.png"),
    });

    const options = {
      observationAPath: whitePath,
      observationBPath: blackPath,
      backgroundA: WHITE_BACKGROUND,
      backgroundB: BLACK_BACKGROUND,
      cleanup: {
        threshold: { alphaLow: 0.05, alphaHigh: 0.95 },
      },
    };

    const resultA = await reconstructPipeline(options);
    const resultB = await reconstructPipeline(options);

    expect(resultA.alpha.data).toEqual(resultB.alpha.data);
    expect(resultA.foreground.data).toEqual(resultB.foreground.data);
  });
});
