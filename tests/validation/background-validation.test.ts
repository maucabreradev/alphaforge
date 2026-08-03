import { describe, expect, it } from "vitest";
import {
  measureBackgroundColor,
  validateBackgroundColors,
  assertBackgroundColorsValid,
  DEFAULT_BACKGROUND_BORDER_WIDTH,
  DEFAULT_BACKGROUND_MISMATCH_THRESHOLD,
} from "../../src/validation/background-validation.js";
import { BackgroundMismatchError } from "../../src/validation/background-errors.js";
import { createImageData } from "./test-image.js";

function createSolidImage(
  width: number,
  height: number,
  color: readonly [number, number, number],
  path = "/test/image.png",
): ReturnType<typeof createImageData> {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = color[0];
    data[i * 4 + 1] = color[1];
    data[i * 4 + 2] = color[2];
    data[i * 4 + 3] = 255;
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

describe("measureBackgroundColor", () => {
  it("returns the correct mean for a solid color", () => {
    const image = createSolidImage(16, 16, [255, 255, 255]);
    const measured = measureBackgroundColor(image, 4);

    expect(measured.mean[0]).toBeCloseTo(1, 10);
    expect(measured.mean[1]).toBeCloseTo(1, 10);
    expect(measured.mean[2]).toBeCloseTo(1, 10);
    expect(measured.variance[0]).toBeCloseTo(0, 10);
    expect(measured.variance[1]).toBeCloseTo(0, 10);
    expect(measured.variance[2]).toBeCloseTo(0, 10);
    expect(measured.min).toEqual([1, 1, 1]);
    expect(measured.max).toEqual([1, 1, 1]);
  });

  it("returns the correct mean for a solid black image", () => {
    const image = createSolidImage(16, 16, [0, 0, 0]);
    const measured = measureBackgroundColor(image, 4);

    expect(measured.mean).toEqual([0, 0, 0]);
    expect(measured.min).toEqual([0, 0, 0]);
    expect(measured.max).toEqual([0, 0, 0]);
  });

  it("samples only the border by default", () => {
    const image = createSolidImage(16, 16, [255, 255, 255]);
    fillInterior(image, [0, 0, 0], 4);

    const measured = measureBackgroundColor(image, 4);
    expect(measured.mean).toEqual([1, 1, 1]);
  });

  it("honors the configured border width", () => {
    const image = createSolidImage(16, 16, [255, 255, 255]);
    fillInterior(image, [0, 0, 0], 6);

    const measuredWide = measureBackgroundColor(image, 4);
    expect(measuredWide.mean).toEqual([1, 1, 1]);

    const measuredNarrow = measureBackgroundColor(image, 1);
    expect(measuredNarrow.mean).toEqual([1, 1, 1]);
  });

  it("reports the correct sample count", () => {
    const width = 16;
    const height = 16;
    const borderWidth = 4;
    const image = createSolidImage(width, height, [255, 255, 255]);
    const measured = measureBackgroundColor(image, borderWidth);

    const horizontalPixels = width * borderWidth * 2;
    const verticalPixels = (height - borderWidth * 2) * borderWidth * 2;
    const expected = horizontalPixels + verticalPixels;

    expect(measured.sampleCount).toBe(expected);
  });

  it("does not modify the input image", () => {
    const image = createSolidImage(8, 8, [128, 128, 128]);
    const original = new Uint8Array(image.data);
    measureBackgroundColor(image, 2);
    expect(image.data).toEqual(original);
  });

  it("samples a single-pixel image as the entire border", () => {
    const image = createSolidImage(1, 1, [255, 0, 0]);
    const measured = measureBackgroundColor(image, 4);

    expect(measured.sampleCount).toBe(1);
    expect(measured.mean[0]).toBeCloseTo(1, 10);
    expect(measured.mean[1]).toBe(0);
    expect(measured.mean[2]).toBe(0);
  });
});

describe("validateBackgroundColors", () => {
  it("returns isValid true for exact declared colors", () => {
    const imageA = createSolidImage(16, 16, [255, 255, 255]);
    const imageB = createSolidImage(16, 16, [0, 0, 0]);

    const result = validateBackgroundColors({
      imageA,
      imageB,
      backgroundA: [1, 1, 1],
      backgroundB: [0, 0, 0],
    });

    expect(result.isValid).toBe(true);
    expect(result.distanceA).toBeCloseTo(0, 10);
    expect(result.distanceB).toBeCloseTo(0, 10);
  });

  it("returns isValid true for small mismatches within threshold", () => {
    const imageA = createSolidImage(16, 16, [254, 254, 254]);
    const imageB = createSolidImage(16, 16, [11, 11, 11]);

    const result = validateBackgroundColors({
      imageA,
      imageB,
      backgroundA: [1, 1, 1],
      backgroundB: [0, 0, 0],
      threshold: 0.1,
    });

    expect(result.isValid).toBe(true);
    expect(result.distanceA).toBeGreaterThan(0);
    expect(result.distanceB).toBeGreaterThan(0);
  });

  it("returns isValid false for mismatches exceeding threshold", () => {
    const imageA = createSolidImage(16, 16, [128, 128, 128]);
    const imageB = createSolidImage(16, 16, [0, 0, 0]);

    const result = validateBackgroundColors({
      imageA,
      imageB,
      backgroundA: [1, 1, 1],
      backgroundB: [0, 0, 0],
      threshold: 0.01,
    });

    expect(result.isValid).toBe(false);
    expect(result.distanceA).toBeGreaterThan(0.01);
    expect(result.distanceB).toBeCloseTo(0, 10);
  });

  it("uses the default threshold when none is provided", () => {
    const imageA = createSolidImage(16, 16, [128, 128, 128]);
    const imageB = createSolidImage(16, 16, [0, 0, 0]);

    const result = validateBackgroundColors({
      imageA,
      imageB,
      backgroundA: [1, 1, 1],
      backgroundB: [0, 0, 0],
    });

    expect(result.threshold).toBe(DEFAULT_BACKGROUND_MISMATCH_THRESHOLD);
    expect(result.isValid).toBe(false);
  });

  it("uses the default border width when none is provided", () => {
    const imageA = createSolidImage(16, 16, [255, 255, 255]);
    const imageB = createSolidImage(16, 16, [0, 0, 0]);

    const result = validateBackgroundColors({
      imageA,
      imageB,
      backgroundA: [1, 1, 1],
      backgroundB: [0, 0, 0],
    });

    expect(result.measuredA.sampleCount).toBe(
      measureBackgroundColor(imageA, DEFAULT_BACKGROUND_BORDER_WIDTH).sampleCount,
    );
    expect(result.isValid).toBe(true);
  });
});

describe("assertBackgroundColorsValid", () => {
  it("does not throw for matching colors", () => {
    const imageA = createSolidImage(16, 16, [255, 255, 255]);
    const imageB = createSolidImage(16, 16, [0, 0, 0]);

    expect(() =>
      assertBackgroundColorsValid({
        imageA,
        imageB,
        backgroundA: [1, 1, 1],
        backgroundB: [0, 0, 0],
      }),
    ).not.toThrow();
  });

  it("throws BackgroundMismatchError for mismatched colors", () => {
    const imageA = createSolidImage(16, 16, [128, 128, 128]);
    const imageB = createSolidImage(16, 16, [0, 0, 0]);

    expect(() =>
      assertBackgroundColorsValid({
        imageA,
        imageB,
        backgroundA: [1, 1, 1],
        backgroundB: [0, 0, 0],
        threshold: 0.01,
      }),
    ).toThrow(BackgroundMismatchError);
  });

  it("includes measured colors and distances in the error context", () => {
    const imageA = createSolidImage(16, 16, [128, 128, 128]);
    const imageB = createSolidImage(16, 16, [0, 0, 0]);

    try {
      assertBackgroundColorsValid({
        imageA,
        imageB,
        backgroundA: [1, 1, 1],
        backgroundB: [0, 0, 0],
        threshold: 0.01,
      });
      expect.fail("Expected BackgroundMismatchError");
    } catch (error) {
      expect(error).toBeInstanceOf(BackgroundMismatchError);
      const mismatchError = error as BackgroundMismatchError;
      expect(mismatchError.context).toBeDefined();
      expect(mismatchError.context!.backgroundA).toEqual([1, 1, 1]);
      expect(mismatchError.context!.backgroundB).toEqual([0, 0, 0]);
      expect(mismatchError.context!.distanceA).toBeGreaterThan(0.01);
      expect(mismatchError.context!.distanceB).toBeCloseTo(0, 10);
      expect(mismatchError.context!.pathA).toBe(imageA.path);
      expect(mismatchError.context!.pathB).toBe(imageB.path);
      expect(mismatchError.context!.measuredA).toBeDefined();
      expect(mismatchError.context!.measuredB).toBeDefined();
    }
  });
});
