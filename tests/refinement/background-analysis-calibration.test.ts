import { describe, expect, it } from "vitest";
import { createSeededRandom } from "../utils/random.js";
import { analyzeBackground } from "../../src/refinement/background-analysis.js";
import { createImageData } from "./test-image.js";

function createSolidImage(
  width: number,
  height: number,
  color: readonly [number, number, number],
): ReturnType<typeof createImageData> {
  const data = new Uint8Array(width * height * 4);

  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = color[0];
    data[i * 4 + 1] = color[1];
    data[i * 4 + 2] = color[2];
    data[i * 4 + 3] = 255;
  }

  return createImageData({ width, height, data });
}

function createNoisyImage(
  width: number,
  height: number,
  baseColor: readonly [number, number, number],
  amplitude: number,
  seed: number,
): ReturnType<typeof createImageData> {
  const random = createSeededRandom(seed);
  const data = new Uint8Array(width * height * 4);

  for (let i = 0; i < width * height; i += 1) {
    const noise = Math.round((random() - 0.5) * 2 * amplitude);

    data[i * 4] = Math.max(0, Math.min(255, baseColor[0] + noise));
    data[i * 4 + 1] = Math.max(0, Math.min(255, baseColor[1] + noise));
    data[i * 4 + 2] = Math.max(0, Math.min(255, baseColor[2] + noise));
    data[i * 4 + 3] = 255;
  }

  return createImageData({ width, height, data });
}

function createGradientVerticalImage(
  width: number,
  height: number,
  topValue: number,
  bottomValue: number,
): ReturnType<typeof createImageData> {
  const data = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y += 1) {
    const value = Math.round(topValue + ((bottomValue - topValue) * y) / (height - 1));

    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      data[index] = value;
      data[index + 1] = value;
      data[index + 2] = value;
      data[index + 3] = 255;
    }
  }

  return createImageData({ width, height, data });
}

function createContaminatedBorderImage(
  width: number,
  height: number,
  background: readonly [number, number, number],
  contaminant: readonly [number, number, number],
): ReturnType<typeof createImageData> {
  const image = createSolidImage(width, height, background);

  for (let y = 0; y < 4; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      image.data[index] = contaminant[0];
      image.data[index + 1] = contaminant[1];
      image.data[index + 2] = contaminant[2];
    }
  }

  return image;
}

describe("background analysis calibration", () => {
  describe("reliable cases", () => {
    it("marks solid white backgrounds as reliable", () => {
      const result = analyzeBackground(createSolidImage(32, 32, [255, 255, 255]));
      expect(result.isReliable).toBe(true);
      expect(result.confidence).toBe(1);
    });

    it("marks solid black backgrounds as reliable", () => {
      const result = analyzeBackground(createSolidImage(32, 32, [0, 0, 0]));
      expect(result.isReliable).toBe(true);
      expect(result.confidence).toBe(1);
    });

    it("marks solid mid-gray backgrounds as reliable", () => {
      const result = analyzeBackground(createSolidImage(32, 32, [128, 128, 128]));
      expect(result.isReliable).toBe(true);
      expect(result.confidence).toBeCloseTo(1, 10);
    });

    it("marks low-noise backgrounds as reliable", () => {
      const result = analyzeBackground(createNoisyImage(32, 32, [128, 128, 128], 1, 12345));
      expect(result.isReliable).toBe(true);
      expect(result.confidence).toBeGreaterThan(0.85);
    });
  });

  describe("unreliable cases", () => {
    it("marks vertical gradients as unreliable", () => {
      const result = analyzeBackground(createGradientVerticalImage(32, 32, 0, 255));
      expect(result.isReliable).toBe(false);
    });

    it("marks border contamination as unreliable", () => {
      const result = analyzeBackground(
        createContaminatedBorderImage(32, 32, [255, 255, 255], [0, 0, 0]),
      );
      expect(result.isReliable).toBe(false);
    });

    it("marks noisy textures as unreliable", () => {
      const result = analyzeBackground(createNoisyImage(32, 32, [128, 128, 128], 40, 67890));
      expect(result.isReliable).toBe(false);
    });

    it("marks very small images as unreliable", () => {
      const result = analyzeBackground(createSolidImage(4, 4, [255, 255, 255]));
      expect(result.isReliable).toBe(false);
    });

    it("marks small images below the required sample count as unreliable", () => {
      const result = analyzeBackground(createSolidImage(8, 8, [255, 255, 255]));
      expect(result.isReliable).toBe(false);
    });
  });
});
