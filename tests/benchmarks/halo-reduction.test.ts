import { describe, expect, it } from "vitest";
import { createAlphaChannel, createContext, createForegroundImage } from "./test-context.js";

const TYPES_URL = new URL("../../benchmarks/metrics/types.mjs", import.meta.url).href;
const HALO_REDUCTION_URL = new URL("../../benchmarks/metrics/halo-reduction.mjs", import.meta.url)
  .href;

const { assertMetricResult } = await import(TYPES_URL);
const { HALO_REDUCTION_METRIC_NAME, haloReductionMetric } = await import(HALO_REDUCTION_URL);

function buildForeground(
  width: number,
  height: number,
  pixelColors: Array<readonly [number, number, number]>,
): ReturnType<typeof createForegroundImage> {
  return createForegroundImage({
    width,
    height,
    data: new Float32Array(pixelColors.flat()),
  });
}

describe("halo reduction metric", () => {
  // 3x3 expected alpha with a semi-transparent vertical edge: each row is
  // [0, 0.5, 1]. The edge pixels are columns 0 and 1; only column 1 is
  // semi-transparent, giving 3 halo pixels.
  const expectedAlpha = () =>
    createAlphaChannel({
      width: 3,
      height: 3,
      data: new Float32Array([0, 0.5, 1, 0, 0.5, 1, 0, 0.5, 1]),
    });

  const haloForeground = () =>
    buildForeground(3, 3, [
      [1, 0, 0],
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 0],
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 0],
      [0, 0, 0],
      [1, 0, 0],
    ]);

  const spilledForeground = () =>
    buildForeground(3, 3, [
      [1, 0, 0],
      [0.5, 0.5, 0.5],
      [1, 0, 0],
      [1, 0, 0],
      [0.5, 0.5, 0.5],
      [1, 0, 0],
      [1, 0, 0],
      [0.5, 0.5, 0.5],
      [1, 0, 0],
    ]);

  it("scores a foreground without halo at 1", () => {
    const foreground = haloForeground();
    const result = haloReductionMetric(
      createContext({
        actualAlpha: expectedAlpha(),
        actualForeground: foreground,
        expectedAlpha: expectedAlpha(),
        expectedForeground: foreground,
      }),
    );
    expect(result.name).toBe(HALO_REDUCTION_METRIC_NAME);
    expect(result.applicable).toBe(true);
    expect(result.score).toBe(1);
    expect(result.raw).toEqual({
      pixelCount: 9,
      haloPixelCount: 3,
      meanNormalizedColorDistance: 0,
      maxNormalizedColorDistance: 0,
    });
  });

  it("scores a known normalized color distance at halo pixels", () => {
    const result = haloReductionMetric(
      createContext({
        actualAlpha: expectedAlpha(),
        actualForeground: spilledForeground(),
        expectedAlpha: expectedAlpha(),
        expectedForeground: haloForeground(),
      }),
    );
    expect(result.raw.haloPixelCount).toBe(3);
    expect(result.raw.meanNormalizedColorDistance).toBeCloseTo(0.5);
    expect(result.raw.maxNormalizedColorDistance).toBeCloseTo(0.5);
    expect(result.score).toBeCloseTo(0.5);
  });

  it("scores the worst possible halo at 0", () => {
    const black = buildForeground(
      3,
      3,
      Array.from({ length: 9 }, () => [0, 0, 0]),
    );
    const white = buildForeground(
      3,
      3,
      Array.from({ length: 9 }, () => [1, 1, 1]),
    );
    const result = haloReductionMetric(
      createContext({
        actualAlpha: expectedAlpha(),
        actualForeground: white,
        expectedAlpha: expectedAlpha(),
        expectedForeground: black,
      }),
    );
    expect(result.score).toBe(0);
  });

  it("reports applicable false when no semi-transparent edge pixels exist", () => {
    const hardEdge = createAlphaChannel({
      width: 3,
      height: 3,
      data: new Float32Array([0, 1, 1, 0, 1, 1, 0, 1, 1]),
    });
    const foreground = buildForeground(
      3,
      3,
      Array.from({ length: 9 }, () => [1, 0, 0]),
    );
    const result = haloReductionMetric(
      createContext({
        actualAlpha: hardEdge,
        actualForeground: foreground,
        expectedAlpha: hardEdge,
        expectedForeground: foreground,
      }),
    );
    expect(result.applicable).toBe(false);
    expect(result.score).toBe(0);
    expect(result.raw).toEqual({});
  });

  it("reports applicable false when ground truth is missing or null", () => {
    expect(haloReductionMetric(createContext()).applicable).toBe(false);
    expect(haloReductionMetric(createContext({ expectedForeground: null })).applicable).toBe(false);
  });

  it("satisfies the metric result contract", () => {
    const foreground = haloForeground();
    const result = haloReductionMetric(
      createContext({
        actualAlpha: expectedAlpha(),
        actualForeground: foreground,
        expectedAlpha: expectedAlpha(),
        expectedForeground: foreground,
      }),
    );
    expect(() => assertMetricResult(result)).not.toThrow();
  });

  it("throws when ground-truth dimensions differ from the actual output", () => {
    const actualForeground = buildForeground(
      3,
      3,
      Array.from({ length: 9 }, () => [1, 0, 0]),
    );
    const expectedForeground = buildForeground(
      2,
      2,
      Array.from({ length: 4 }, () => [1, 0, 0]),
    );
    expect(() =>
      haloReductionMetric(
        createContext({
          actualAlpha: expectedAlpha(),
          actualForeground,
          expectedAlpha: expectedAlpha(),
          expectedForeground,
        }),
      ),
    ).toThrow(RangeError);
  });

  it("is deterministic and does not mutate inputs", () => {
    const foreground = haloForeground();
    const context = createContext({
      actualAlpha: expectedAlpha(),
      actualForeground: foreground,
      expectedAlpha: expectedAlpha(),
      expectedForeground: foreground,
    });
    const contextSnapshot = structuredClone(context);

    const first = haloReductionMetric(context);
    const second = haloReductionMetric(context);

    expect(second).toEqual(first);
    expect(context).toEqual(contextSnapshot);
  });
});
