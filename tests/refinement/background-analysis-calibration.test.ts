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

  describe("border-median robustness", () => {
    it("produces an accurate background estimate when contamination is below 50% of an edge", () => {
      const image = createSolidImage(64, 64, [255, 255, 255]);

      // Contaminate a single row on the top edge (16% of the top edge).
      for (let x = 0; x < 64; x += 1) {
        const index = x * 4;
        image.data[index] = 0;
        image.data[index + 1] = 0;
        image.data[index + 2] = 0;
      }

      const meanResult = analyzeBackground(image, { strategy: "border-mean" });
      const medianResult = analyzeBackground(image, { strategy: "border-median" });

      const meanShift = Math.sqrt(
        (1 - meanResult.background[0]) ** 2 +
          (1 - meanResult.background[1]) ** 2 +
          (1 - meanResult.background[2]) ** 2,
      );
      const medianShift = Math.sqrt(
        (1 - medianResult.background[0]) ** 2 +
          (1 - medianResult.background[1]) ** 2 +
          (1 - medianResult.background[2]) ** 2,
      );

      expect(medianShift).toBeLessThan(meanShift);
      expect(medianResult.background[0]).toBeCloseTo(1, 10);
      expect(medianResult.background[1]).toBeCloseTo(1, 10);
      expect(medianResult.background[2]).toBeCloseTo(1, 10);
    });

    it("fails when contamination exceeds 50% of the total border", () => {
      const image = createSolidImage(64, 64, [255, 255, 255]);

      // Contaminate three rows/columns on every edge. This contaminates well
      // over 50% of the total border samples, so the overall median shifts.
      for (let y = 0; y < 3; y += 1) {
        for (let x = 0; x < 64; x += 1) {
          const topIndex = (y * 64 + x) * 4;
          const bottomIndex = ((63 - y) * 64 + x) * 4;
          image.data[topIndex] = 0;
          image.data[topIndex + 1] = 0;
          image.data[topIndex + 2] = 0;
          image.data[bottomIndex] = 0;
          image.data[bottomIndex + 1] = 0;
          image.data[bottomIndex + 2] = 0;
        }
      }

      for (let x = 0; x < 3; x += 1) {
        for (let y = 3; y < 61; y += 1) {
          const leftIndex = (y * 64 + x) * 4;
          const rightIndex = (y * 64 + (63 - x)) * 4;
          image.data[leftIndex] = 0;
          image.data[leftIndex + 1] = 0;
          image.data[leftIndex + 2] = 0;
          image.data[rightIndex] = 0;
          image.data[rightIndex + 1] = 0;
          image.data[rightIndex + 2] = 0;
        }
      }

      const result = analyzeBackground(image, { strategy: "border-median" });

      expect(result.background[0]).toBeCloseTo(0, 2);
      expect(result.background[1]).toBeCloseTo(0, 2);
      expect(result.background[2]).toBeCloseTo(0, 2);
      expect(result.isReliable).toBe(false);
    });
  });

  describe("histogram-peak calibration", () => {
    it("selects the dominant peak from a low-noise image", () => {
      const result = analyzeBackground(createNoisyImage(32, 32, [128, 128, 128], 1, 12345), {
        strategy: "histogram-peak",
      });

      expect(result.isReliable).toBe(true);
      expect(result.background[0]).toBeCloseTo(result.background[1], 3);
      expect(result.background[1]).toBeCloseTo(result.background[2], 3);
    });

    it("rejects a heavily textured background", () => {
      const result = analyzeBackground(createNoisyImage(32, 32, [128, 128, 128], 40, 67890), {
        strategy: "histogram-peak",
      });

      expect(result.isReliable).toBe(false);
    });
  });
});
