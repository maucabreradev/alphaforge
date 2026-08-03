import { describe, expect, it } from "vitest";
import { createImageData } from "../helpers/create-image-data.js";
import { composeObservation, constantForeground } from "../reconstruction/helpers.js";
import { reconstructAlpha, reconstructForeground } from "../../src/reconstruction/index.js";
import { analyzeBackground } from "../../src/refinement/background-analysis.js";
import type { LinearImageData } from "../../src/color/index.js";

const WHITE_BACKGROUND: readonly [number, number, number] = [1, 1, 1];
const BLACK_BACKGROUND: readonly [number, number, number] = [0, 0, 0];
const FOREGROUND: readonly [number, number, number] = [0.4, 0.6, 0.8];

function toImageData(linear: LinearImageData): ReturnType<typeof createImageData> {
  const data = new Uint8Array(linear.width * linear.height * 4);

  for (let i = 0; i < linear.width * linear.height; i += 1) {
    const r = linear.data[i * 4];
    const g = linear.data[i * 4 + 1];
    const b = linear.data[i * 4 + 2];

    data[i * 4] = Math.max(0, Math.min(255, Math.round(linearToSrgb(r) * 255)));
    data[i * 4 + 1] = Math.max(0, Math.min(255, Math.round(linearToSrgb(g) * 255)));
    data[i * 4 + 2] = Math.max(0, Math.min(255, Math.round(linearToSrgb(b) * 255)));
    data[i * 4 + 3] = 255;
  }

  return createImageData({ width: linear.width, height: linear.height, data });
}

function linearToSrgb(value: number): number {
  if (value <= 0.0031308) {
    return value * 12.92;
  }
  return 1.055 * value ** (1 / 2.4) - 0.055;
}

function createAlphaMaskFromAlpha(alpha: { data: Float32Array; width: number; height: number }): {
  width: number;
  height: number;
  data: Float32Array;
} {
  return {
    width: alpha.width,
    height: alpha.height,
    data: new Float32Array(alpha.data),
  };
}

describe("alpha-aware background analysis", () => {
  it("excludes foreground pixels from the border estimate using an alpha mask", () => {
    const width = 16;
    const height = 16;
    const alphaData = new Float32Array(width * height).fill(0);

    // Create a solid foreground square that touches the top border.
    for (let y = 0; y < 8; y += 1) {
      for (let x = 4; x < 12; x += 1) {
        alphaData[y * width + x] = 1;
      }
    }

    const observation1 = composeObservation({
      width,
      height,
      foreground: constantForeground(FOREGROUND),
      alpha: (pixel) => alphaData[pixel],
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width,
      height,
      foreground: constantForeground(FOREGROUND),
      alpha: (pixel) => alphaData[pixel],
      background: BLACK_BACKGROUND,
    });

    const imageA = toImageData(observation1);

    // Without the mask, the foreground square contaminates the top border.
    const withoutMask = analyzeBackground(imageA, { strategy: "border-mean" });
    expect(withoutMask.isReliable).toBe(false);

    // Reconstruct the alpha channel using the declared backgrounds.
    const reconstructedAlpha = reconstructAlpha({
      input1: { observation: observation1, background: WHITE_BACKGROUND },
      input2: { observation: observation2, background: BLACK_BACKGROUND },
    });

    const mask = createAlphaMaskFromAlpha(reconstructedAlpha);

    // With the mask, the foreground pixels are excluded from the border estimate.
    const withMask = analyzeBackground(imageA, {
      strategy: "border-mean",
      alphaMask: mask,
    });
    expect(withMask.isReliable).toBe(true);
    expect(withMask.background[0]).toBeCloseTo(1, 10);
    expect(withMask.background[1]).toBeCloseTo(1, 10);
    expect(withMask.background[2]).toBeCloseTo(1, 10);
  });

  it("supports the two-pass background refinement workflow", () => {
    const width = 16;
    const height = 16;
    const alphaData = new Float32Array(width * height).fill(0);

    // Foreground object touching the left border.
    for (let y = 4; y < 12; y += 1) {
      for (let x = 0; x < 6; x += 1) {
        alphaData[y * width + x] = 1;
      }
    }

    const observation1 = composeObservation({
      width,
      height,
      foreground: constantForeground(FOREGROUND),
      alpha: (pixel) => alphaData[pixel],
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width,
      height,
      foreground: constantForeground(FOREGROUND),
      alpha: (pixel) => alphaData[pixel],
      background: BLACK_BACKGROUND,
    });

    const imageA = toImageData(observation1);
    const imageB = toImageData(observation2);

    // First pass: reconstruct with declared backgrounds.
    const firstPassAlpha = reconstructAlpha({
      input1: { observation: observation1, background: WHITE_BACKGROUND },
      input2: { observation: observation2, background: BLACK_BACKGROUND },
    });

    // Use the first-pass alpha as a mask to refine background estimates.
    const maskA = createAlphaMaskFromAlpha(firstPassAlpha);
    const maskB = createAlphaMaskFromAlpha(firstPassAlpha);
    const refinedA = analyzeBackground(imageA, { alphaMask: maskA });
    const refinedB = analyzeBackground(imageB, { alphaMask: maskB });

    expect(refinedA.isReliable).toBe(true);
    expect(refinedB.isReliable).toBe(true);
    expect(refinedA.background[0]).toBeCloseTo(1, 10);
    expect(refinedB.background[0]).toBeCloseTo(0, 10);

    // Second pass: reconstruct with refined backgrounds.
    const secondPassAlpha = reconstructAlpha({
      input1: { observation: observation1, background: refinedA.background },
      input2: { observation: observation2, background: refinedB.background },
    });
    const secondPassForeground = reconstructForeground({
      inputs: [
        { observation: observation1, background: refinedA.background },
        { observation: observation2, background: refinedB.background },
      ],
      alpha: secondPassAlpha,
    });

    expect(secondPassAlpha.width).toBe(width);
    expect(secondPassAlpha.height).toBe(height);
    expect(secondPassForeground.width).toBe(width);
    expect(secondPassForeground.height).toBe(height);
  });

  it("throws when the alpha mask dimensions do not match the image", () => {
    const image = createImageData({ width: 8, height: 8 });
    const mask = {
      width: 4,
      height: 4,
      data: new Float32Array(16),
    };

    expect(() => analyzeBackground(image, { alphaMask: mask })).toThrow(
      "alphaMask width (4) must match image width (8).",
    );
  });

  it("throws when the alpha mask data length is incorrect", () => {
    const image = createImageData({ width: 4, height: 4 });
    const mask = {
      width: 4,
      height: 4,
      data: new Float32Array(15),
    };

    expect(() => analyzeBackground(image, { alphaMask: mask })).toThrow(
      "alphaMask data length 15 does not match expected 16.",
    );
  });

  it("throws when the alpha mask contains out-of-range values", () => {
    const image = createImageData({ width: 4, height: 4 });
    const data = new Float32Array(16).fill(0.5);
    data[0] = 1.5;
    const mask = { width: 4, height: 4, data };

    expect(() => analyzeBackground(image, { alphaMask: mask })).toThrow(
      "alphaMask value at index 0 is outside the valid range [0, 1].",
    );
  });

  it("throws when the alpha mask threshold is out of range", () => {
    const image = createImageData({ width: 4, height: 4 });
    const mask = {
      width: 4,
      height: 4,
      data: new Float32Array(16),
    };

    expect(() => analyzeBackground(image, { alphaMask: mask, alphaMaskThreshold: 1.5 })).toThrow(
      "alphaMaskThreshold must be in [0, 1], got 1.5.",
    );
  });

  it("does not mutate the input alpha mask", () => {
    const width = 8;
    const height = 8;
    const image = createImageData({ width, height });
    const maskData = new Float32Array(width * height).fill(0.5);
    const mask = { width, height, data: maskData };
    const original = new Float32Array(maskData);

    analyzeBackground(image, { alphaMask: mask });

    expect(mask.data).toEqual(original);
  });
});
