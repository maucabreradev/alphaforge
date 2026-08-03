import { describe, expect, it } from "vitest";
import {
  analyzeBackground,
  DEFAULT_BACKGROUND_ANALYSIS_HISTOGRAM_BINS,
} from "../../src/refinement/background-analysis.js";
import { createImageData } from "../helpers/create-image-data.js";

function createSolidImage(
  width: number,
  height: number,
  color: readonly [number, number, number],
  alpha = 255,
): ReturnType<typeof createImageData> {
  const data = new Uint8Array(width * height * 4);

  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = color[0];
    data[i * 4 + 1] = color[1];
    data[i * 4 + 2] = color[2];
    data[i * 4 + 3] = alpha;
  }

  return createImageData({ width, height, data });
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

function createNoisyImage(
  width: number,
  height: number,
  baseColor: readonly [number, number, number],
  amplitude: number,
  seed: number,
): ReturnType<typeof createImageData> {
  // Simple deterministic LCG for test reproducibility.
  let state = seed >>> 0;
  const next = (): number => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };

  const data = new Uint8Array(width * height * 4);

  for (let i = 0; i < width * height; i += 1) {
    const noise = Math.round((next() - 0.5) * 2 * amplitude);

    data[i * 4] = Math.max(0, Math.min(255, baseColor[0] + noise));
    data[i * 4 + 1] = Math.max(0, Math.min(255, baseColor[1] + noise));
    data[i * 4 + 2] = Math.max(0, Math.min(255, baseColor[2] + noise));
    data[i * 4 + 3] = 255;
  }

  return createImageData({ width, height, data });
}

describe("border-median background analysis strategy", () => {
  it("returns a perfect score for a solid white background", () => {
    const image = createSolidImage(16, 16, [255, 255, 255]);
    const result = analyzeBackground(image, { strategy: "border-median" });

    expect(result.background[0]).toBeCloseTo(1, 10);
    expect(result.background[1]).toBeCloseTo(1, 10);
    expect(result.background[2]).toBeCloseTo(1, 10);
    expect(result.variance).toEqual([0, 0, 0]);
    expect(result.range).toEqual([0, 0, 0]);
    expect(result.confidence).toBeCloseTo(1, 10);
    expect(result.isReliable).toBe(true);
    expect(result.strategy).toBe("border-median");
  });

  it("returns the correct linear median for a solid gray background", () => {
    const image = createSolidImage(16, 16, [128, 128, 128]);
    const result = analyzeBackground(image, { strategy: "border-median" });

    const expected = result.background[0];
    expect(result.background[1]).toBeCloseTo(expected, 10);
    expect(result.background[2]).toBeCloseTo(expected, 10);
    expect(result.variance[0]).toBeCloseTo(0, 10);
    expect(result.variance[1]).toBeCloseTo(0, 10);
    expect(result.variance[2]).toBeCloseTo(0, 10);
  });

  it("is robust to a small strip of foreground contamination on one edge", () => {
    const image = createSolidImage(32, 32, [255, 255, 255]);
    // Contaminate one row of the top border with black. With a border width
    // of 4, the top edge contains 32 * 4 = 128 pixels. The single contaminated
    // row is well below the 50% threshold required to shift the median, even
    // though the global variance makes both estimates unreliable.
    fillRegion(image, 0, 0, 32, 1, [0, 0, 0]);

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

  it("still fails when contamination exceeds 50% of an edge", () => {
    const image = createSolidImage(32, 32, [255, 255, 255]);
    // Contaminate three of the four border rows on the top edge.
    fillRegion(image, 0, 0, 32, 3, [0, 0, 0]);

    const result = analyzeBackground(image, { strategy: "border-median" });

    expect(result.isReliable).toBe(false);
  });

  it("does not modify the input image", () => {
    const image = createSolidImage(8, 8, [128, 128, 128]);
    const original = new Uint8Array(image.data);

    analyzeBackground(image, { strategy: "border-median" });

    expect(image.data).toEqual(original);
  });
});

describe("histogram-peak background analysis strategy", () => {
  it("returns a perfect score for a solid white background", () => {
    const image = createSolidImage(16, 16, [255, 255, 255]);
    const result = analyzeBackground(image, { strategy: "histogram-peak" });

    expect(result.background[0]).toBeCloseTo(1, 10);
    expect(result.background[1]).toBeCloseTo(1, 10);
    expect(result.background[2]).toBeCloseTo(1, 10);
    expect(result.variance).toEqual([0, 0, 0]);
    expect(result.range).toEqual([0, 0, 0]);
    expect(result.confidence).toBeCloseTo(1, 10);
    expect(result.isReliable).toBe(true);
    expect(result.strategy).toBe("histogram-peak");
  });

  it("selects the dominant background color from a low-noise image", () => {
    const image = createNoisyImage(32, 32, [128, 128, 128], 1, 12345);
    const result = analyzeBackground(image, { strategy: "histogram-peak" });

    // The dominant peak should be close to the base color, while the mean
    // may be slightly shifted by the asymmetric noise clipping.
    expect(result.background[0]).toBeCloseTo(result.background[1], 3);
    expect(result.background[1]).toBeCloseTo(result.background[2], 3);
    expect(result.isReliable).toBe(true);
  });

  it("rejects a heavily textured background even with histogram peak", () => {
    const image = createNoisyImage(32, 32, [128, 128, 128], 40, 67890);
    const result = analyzeBackground(image, { strategy: "histogram-peak" });

    expect(result.isReliable).toBe(false);
  });

  it("uses the configured histogram bin count", () => {
    const image = createSolidImage(32, 32, [128, 128, 128]);
    const defaultBins = analyzeBackground(image, { strategy: "histogram-peak" });
    const customBins = analyzeBackground(image, { strategy: "histogram-peak", histogramBins: 8 });

    expect(defaultBins.background[0]).toBeCloseTo(customBins.background[0], 10);
    expect(defaultBins.background[1]).toBeCloseTo(customBins.background[1], 10);
    expect(defaultBins.background[2]).toBeCloseTo(customBins.background[2], 10);
  });

  it("throws for an invalid histogram bin count", () => {
    const image = createSolidImage(16, 16, [255, 255, 255]);

    expect(() =>
      analyzeBackground(image, { strategy: "histogram-peak", histogramBins: 1 }),
    ).toThrow("histogramBins must be an integer >= 2");

    expect(() =>
      analyzeBackground(image, { strategy: "histogram-peak", histogramBins: 1.5 }),
    ).toThrow("histogramBins must be an integer >= 2");
  });

  it("does not modify the input image", () => {
    const image = createSolidImage(8, 8, [128, 128, 128]);
    const original = new Uint8Array(image.data);

    analyzeBackground(image, { strategy: "histogram-peak" });

    expect(image.data).toEqual(original);
  });

  it("exposes the default histogram bin constant", () => {
    expect(DEFAULT_BACKGROUND_ANALYSIS_HISTOGRAM_BINS).toBe(32);
    expect(typeof DEFAULT_BACKGROUND_ANALYSIS_HISTOGRAM_BINS).toBe("number");
  });

  it("produces a deterministic sample count", () => {
    const image = createSolidImage(16, 16, [255, 255, 255]);
    const result = analyzeBackground(image, { strategy: "histogram-peak" });

    expect(result.sampleCount).toBe(2 * 4 * (16 + 16 - 2 * 4));
  });
});

describe("strategy comparison", () => {
  it("agrees on uniform backgrounds", () => {
    const image = createSolidImage(16, 16, [128, 128, 128]);

    const meanResult = analyzeBackground(image, { strategy: "border-mean" });
    const medianResult = analyzeBackground(image, { strategy: "border-median" });
    const histogramResult = analyzeBackground(image, { strategy: "histogram-peak" });

    expect(meanResult.background[0]).toBeCloseTo(medianResult.background[0], 10);
    expect(meanResult.background[0]).toBeCloseTo(histogramResult.background[0], 10);
  });

  it("border-median produces a more accurate background estimate than border-mean under contamination", () => {
    const image = createSolidImage(32, 32, [255, 255, 255]);
    fillRegion(image, 0, 0, 32, 2, [0, 0, 0]);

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
  });
});
