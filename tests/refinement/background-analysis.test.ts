import { describe, expect, it } from "vitest";
import { srgbToLinearChannel } from "../../src/color/srgb.js";
import {
  analyzeBackground,
  DEFAULT_BACKGROUND_ANALYSIS_BORDER_WIDTH,
  DEFAULT_BACKGROUND_ANALYSIS_EDGE_TOLERANCE,
  DEFAULT_BACKGROUND_ANALYSIS_REQUIRED_SAMPLE_COUNT,
  DEFAULT_BACKGROUND_ANALYSIS_RELIABILITY_THRESHOLD,
  DEFAULT_BACKGROUND_ANALYSIS_VARIANCE_TOLERANCE,
} from "../../src/refinement/background-analysis.js";
import { createImageData } from "./test-image.js";

function createSolidImage(
  width: number,
  height: number,
  color: readonly [number, number, number],
  alpha = 255,
  path = "/test/image.png",
): ReturnType<typeof createImageData> {
  const data = new Uint8Array(width * height * 4);

  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = color[0];
    data[i * 4 + 1] = color[1];
    data[i * 4 + 2] = color[2];
    data[i * 4 + 3] = alpha;
  }

  return createImageData({ width, height, data, path });
}

function fillInterior(
  image: ReturnType<typeof createImageData>,
  color: readonly [number, number, number],
  borderWidth: number,
): void {
  for (let y = borderWidth; y < image.height - borderWidth; y += 1) {
    for (let x = borderWidth; x < image.width - borderWidth; x += 1) {
      const index = (y * image.width + x) * 4;
      image.data[index] = color[0];
      image.data[index + 1] = color[1];
      image.data[index + 2] = color[2];
    }
  }
}

function fillRegion(
  image: ReturnType<typeof createImageData>,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: readonly [number, number, number],
): void {
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const index = (y * image.width + x) * 4;
      image.data[index] = color[0];
      image.data[index + 1] = color[1];
      image.data[index + 2] = color[2];
    }
  }
}

function expectedSampleCount(width: number, height: number, borderWidth: number): number {
  const w = Math.min(
    Math.max(1, Math.floor(width / 2)),
    Math.max(1, Math.floor(height / 2)),
    borderWidth,
  );

  if (w * 2 >= Math.min(width, height)) {
    return width * height;
  }

  return 2 * w * (width + height - 2 * w);
}

function linear(value: number): number {
  return srgbToLinearChannel(value / 255);
}

describe("analyzeBackground", () => {
  it("returns a perfect score for a solid white background", () => {
    const image = createSolidImage(16, 16, [255, 255, 255]);
    const result = analyzeBackground(image);

    expect(result.background[0]).toBeCloseTo(1, 10);
    expect(result.background[1]).toBeCloseTo(1, 10);
    expect(result.background[2]).toBeCloseTo(1, 10);
    expect(result.variance).toEqual([0, 0, 0]);
    expect(result.range).toEqual([0, 0, 0]);
    expect(result.confidence).toBeCloseTo(1, 10);
    expect(result.isReliable).toBe(true);
    expect(result.sampleCount).toBe(
      expectedSampleCount(16, 16, DEFAULT_BACKGROUND_ANALYSIS_BORDER_WIDTH),
    );
    expect(result.concerns).toHaveLength(0);
  });

  it("returns a perfect score for a solid black background", () => {
    const image = createSolidImage(16, 16, [0, 0, 0]);
    const result = analyzeBackground(image);

    expect(result.background).toEqual([0, 0, 0]);
    expect(result.variance).toEqual([0, 0, 0]);
    expect(result.range).toEqual([0, 0, 0]);
    expect(result.confidence).toBeCloseTo(1, 10);
    expect(result.isReliable).toBe(true);
  });

  it("returns the correct linear mean for a solid gray background", () => {
    const image = createSolidImage(16, 16, [128, 128, 128]);
    const result = analyzeBackground(image);
    const expected = linear(128);

    expect(result.background[0]).toBeCloseTo(expected, 10);
    expect(result.background[1]).toBeCloseTo(expected, 10);
    expect(result.background[2]).toBeCloseTo(expected, 10);
    expect(result.variance[0]).toBeCloseTo(0, 10);
    expect(result.variance[1]).toBeCloseTo(0, 10);
    expect(result.variance[2]).toBeCloseTo(0, 10);
  });

  it("returns the correct linear mean for a solid red background", () => {
    const image = createSolidImage(16, 16, [255, 0, 0]);
    const result = analyzeBackground(image);

    expect(result.background[0]).toBeCloseTo(1, 10);
    expect(result.background[1]).toBe(0);
    expect(result.background[2]).toBe(0);
  });

  it("ignores the interior when the border is uniform", () => {
    const image = createSolidImage(16, 16, [255, 255, 255]);
    fillInterior(image, [0, 0, 0], 4);

    const result = analyzeBackground(image);

    expect(result.background[0]).toBeCloseTo(1, 10);
    expect(result.background[1]).toBeCloseTo(1, 10);
    expect(result.background[2]).toBeCloseTo(1, 10);
    expect(result.isReliable).toBe(true);
  });

  it("samples only the configured border width", () => {
    const image = createSolidImage(16, 16, [255, 255, 255]);
    fillInterior(image, [0, 0, 0], 6);

    const narrow = analyzeBackground(image, { borderWidth: 2 });
    const wide = analyzeBackground(image, { borderWidth: 4 });

    expect(narrow.background).toEqual([1, 1, 1]);
    expect(narrow.isReliable).toBe(true);
    expect(wide.background).toEqual([1, 1, 1]);
    expect(wide.isReliable).toBe(true);
  });

  it("flags a contaminated top border as unreliable", () => {
    const image = createSolidImage(16, 16, [255, 255, 255]);
    fillRegion(image, 0, 0, 16, 4, [0, 0, 0]);

    const result = analyzeBackground(image);

    expect(result.isReliable).toBe(false);
    expect(result.confidence).toBeLessThan(1);
    expect(result.concerns.length).toBeGreaterThan(0);
  });

  it("flags a vertical gradient as unreliable", () => {
    const image = createImageData({ width: 16, height: 16 });

    for (let y = 0; y < 16; y += 1) {
      const value = Math.round((y / 15) * 255);
      for (let x = 0; x < 16; x += 1) {
        const index = (y * 16 + x) * 4;
        image.data[index] = value;
        image.data[index + 1] = value;
        image.data[index + 2] = value;
        image.data[index + 3] = 255;
      }
    }

    const result = analyzeBackground(image);

    expect(result.isReliable).toBe(false);
    expect(result.confidence).toBeLessThan(1);
  });

  it("flags a horizontal gradient as unreliable", () => {
    const image = createImageData({ width: 16, height: 16 });

    for (let x = 0; x < 16; x += 1) {
      const value = Math.round((x / 15) * 255);
      for (let y = 0; y < 16; y += 1) {
        const index = (y * 16 + x) * 4;
        image.data[index] = value;
        image.data[index + 1] = value;
        image.data[index + 2] = value;
        image.data[index + 3] = 255;
      }
    }

    const result = analyzeBackground(image);

    expect(result.isReliable).toBe(false);
    expect(result.confidence).toBeLessThan(1);
  });

  it("flags a diagonal gradient as unreliable", () => {
    const width = 16;
    const height = 16;
    const image = createImageData({ width, height });

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const value = Math.round(((x + y) / (width + height - 2)) * 255);
        const index = (y * width + x) * 4;
        image.data[index] = value;
        image.data[index + 1] = value;
        image.data[index + 2] = value;
        image.data[index + 3] = 255;
      }
    }

    const result = analyzeBackground(image);

    expect(result.isReliable).toBe(false);
    expect(result.confidence).toBeLessThan(1);
  });

  it("flags a partially contaminated border as unreliable", () => {
    const image = createSolidImage(16, 16, [255, 255, 255]);
    fillRegion(image, 0, 0, 8, 4, [0, 0, 0]);

    const result = analyzeBackground(image);

    expect(result.isReliable).toBe(false);
    expect(result.confidence).toBeLessThan(1);
    expect(result.concerns.length).toBeGreaterThan(0);
  });

  it("flags a small image as unreliable due to insufficient samples", () => {
    const image = createSolidImage(1, 1, [255, 255, 255]);
    const result = analyzeBackground(image);

    expect(result.sampleCount).toBe(1);
    expect(result.isReliable).toBe(false);
  });

  it("handles a single-pixel image deterministically", () => {
    const image = createSolidImage(1, 1, [255, 0, 0]);
    const result = analyzeBackground(image);

    expect(result.background[0]).toBeCloseTo(1, 10);
    expect(result.background[1]).toBe(0);
    expect(result.background[2]).toBe(0);
  });

  it("does not modify the input image", () => {
    const image = createSolidImage(8, 8, [128, 128, 128]);
    const original = new Uint8Array(image.data);

    analyzeBackground(image);

    expect(image.data).toEqual(original);
  });

  it("ignores the image path", () => {
    const imageA = createSolidImage(16, 16, [255, 255, 255], 255, "/a.png");
    const imageB = createSolidImage(16, 16, [255, 255, 255], 255, "/b.png");

    const resultA = analyzeBackground(imageA);
    const resultB = analyzeBackground(imageB);

    expect(resultA.background).toEqual(resultB.background);
    expect(resultA.confidence).toBe(resultB.confidence);
  });

  it("ignores the alpha channel", () => {
    const image = createSolidImage(16, 16, [255, 255, 255], 0);
    const result = analyzeBackground(image);

    expect(result.background).toEqual([1, 1, 1]);
    expect(result.isReliable).toBe(true);
  });

  it("produces identical analysis for transparent and opaque borders", () => {
    const transparent = createSolidImage(16, 16, [128, 128, 128], 0);
    const opaque = createSolidImage(16, 16, [128, 128, 128], 255);

    const resultTransparent = analyzeBackground(transparent);
    const resultOpaque = analyzeBackground(opaque);

    expect(resultTransparent.background).toEqual(resultOpaque.background);
    expect(resultTransparent.variance).toEqual(resultOpaque.variance);
    expect(resultTransparent.range).toEqual(resultOpaque.range);
    expect(resultTransparent.confidence).toBe(resultOpaque.confidence);
    expect(resultTransparent.isReliable).toBe(resultOpaque.isReliable);
  });

  it("ignores varying alpha values when RGB channels are uniform", () => {
    const image = createImageData({ width: 16, height: 16 });

    for (let i = 0; i < 16 * 16; i += 1) {
      image.data[i * 4] = 200;
      image.data[i * 4 + 1] = 200;
      image.data[i * 4 + 2] = 200;
      image.data[i * 4 + 3] = (i * 17) % 256;
    }

    const result = analyzeBackground(image);

    expect(result.background[0]).toBeCloseTo(result.background[1], 10);
    expect(result.background[1]).toBeCloseTo(result.background[2], 10);
    expect(result.variance[0]).toBeCloseTo(0, 10);
    expect(result.variance[1]).toBeCloseTo(0, 10);
    expect(result.variance[2]).toBeCloseTo(0, 10);
    expect(result.isReliable).toBe(true);
  });

  it("reports a deterministic sample count", () => {
    const image = createSolidImage(16, 16, [255, 255, 255]);
    const result = analyzeBackground(image);

    expect(result.sampleCount).toBe(
      expectedSampleCount(16, 16, DEFAULT_BACKGROUND_ANALYSIS_BORDER_WIDTH),
    );
  });

  it("throws for an unsupported strategy", () => {
    const image = createSolidImage(16, 16, [255, 255, 255]);

    expect(() => analyzeBackground(image, { strategy: "invalid-strategy" as never })).toThrow(
      'Unsupported background analysis strategy "invalid-strategy".',
    );
  });

  it("throws for an invalid format", () => {
    const image = createImageData({
      width: 4,
      height: 4,
      format: "rgb8",
      data: new Uint8Array(4 * 4 * 4),
    });

    expect(() => analyzeBackground(image)).toThrow('Background analysis requires format "rgba8"');
  });

  it("throws for an invalid channel count", () => {
    const image = createImageData({
      width: 4,
      height: 4,
      channels: 3,
      data: new Uint8Array(4 * 4 * 3),
    });

    expect(() => analyzeBackground(image)).toThrow("Background analysis requires 4 channels");
  });

  it("throws for non-positive dimensions", () => {
    const image = createImageData({
      width: 0,
      height: 4,
      data: new Uint8Array(0),
    });

    expect(() => analyzeBackground(image)).toThrow("positive dimensions");
  });

  it("throws for a data length mismatch", () => {
    const image = createImageData({
      width: 4,
      height: 4,
      data: new Uint8Array(4 * 4 * 4 - 1),
    });

    expect(() => analyzeBackground(image)).toThrow("data length mismatch");
  });
});

describe("background analysis defaults", () => {
  it("exposes the expected default constants", () => {
    expect(typeof DEFAULT_BACKGROUND_ANALYSIS_BORDER_WIDTH).toBe("number");
    expect(typeof DEFAULT_BACKGROUND_ANALYSIS_VARIANCE_TOLERANCE).toBe("number");
    expect(typeof DEFAULT_BACKGROUND_ANALYSIS_EDGE_TOLERANCE).toBe("number");
    expect(typeof DEFAULT_BACKGROUND_ANALYSIS_REQUIRED_SAMPLE_COUNT).toBe("number");
    expect(typeof DEFAULT_BACKGROUND_ANALYSIS_RELIABILITY_THRESHOLD).toBe("number");

    expect(DEFAULT_BACKGROUND_ANALYSIS_BORDER_WIDTH).toBeGreaterThan(0);
    expect(DEFAULT_BACKGROUND_ANALYSIS_VARIANCE_TOLERANCE).toBeGreaterThan(0);
    expect(DEFAULT_BACKGROUND_ANALYSIS_EDGE_TOLERANCE).toBeGreaterThan(0);
    expect(DEFAULT_BACKGROUND_ANALYSIS_REQUIRED_SAMPLE_COUNT).toBeGreaterThan(0);
    expect(DEFAULT_BACKGROUND_ANALYSIS_RELIABILITY_THRESHOLD).toBeGreaterThan(0);
    expect(DEFAULT_BACKGROUND_ANALYSIS_RELIABILITY_THRESHOLD).toBeLessThanOrEqual(1);
  });
});
