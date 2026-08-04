import { describe, expect, it } from "vitest";
import { createAlphaChannel, createContext, createForegroundImage } from "./test-context.js";

const VALIDATE_INPUTS_URL = new URL(
  "../../benchmarks/metrics/helpers/validate-inputs.mjs",
  import.meta.url,
).href;
const STATS_URL = new URL("../../benchmarks/metrics/helpers/stats.mjs", import.meta.url).href;
const ALPHA_ERRORS_URL = new URL(
  "../../benchmarks/metrics/helpers/alpha-errors.mjs",
  import.meta.url,
).href;
const EDGE_PIXELS_URL = new URL("../../benchmarks/metrics/helpers/edge-pixels.mjs", import.meta.url)
  .href;
const COLOR_DISTANCE_URL = new URL(
  "../../benchmarks/metrics/helpers/color-distance.mjs",
  import.meta.url,
).href;
const NORMALIZE_URL = new URL("../../benchmarks/metrics/helpers/normalize.mjs", import.meta.url)
  .href;

const {
  assertAlphaChannelData,
  assertForegroundImageData,
  assertLinearColor,
  assertMatchingDimensions,
  assertMetricContext,
} = await import(VALIDATE_INPUTS_URL);

const { sum, mean, max } = await import(STATS_URL);

const { alphaAbsoluteErrors, alphaErrorStats, alphaMaxAbsoluteError, alphaMeanAbsoluteError } =
  await import(ALPHA_ERRORS_URL);

const { DEFAULT_EDGE_TOLERANCE, countEdgePixels, detectEdgePixels } = await import(EDGE_PIXELS_URL);

const { euclideanColorDistance, normalizedColorDistance, squaredColorDistance } = await import(
  COLOR_DISTANCE_URL
);

const { clamp, errorToScore } = await import(NORMALIZE_URL);

function gridAlpha(values: number[][]): ReturnType<typeof createAlphaChannel> {
  const height = values.length;
  const width = values[0].length;
  return createAlphaChannel({ width, height, data: new Float32Array(values.flat()) });
}

describe("benchmark metric helpers: validate-inputs", () => {
  it("accepts valid alpha channel data", () => {
    const alpha = createAlphaChannel({ width: 2, height: 1, data: new Float32Array([0, 1]) });
    expect(assertAlphaChannelData(alpha, "alpha")).toBe(alpha);
  });

  it("rejects alpha channel data that is not an object", () => {
    expect(() => assertAlphaChannelData(null, "alpha")).toThrow(TypeError);
  });

  it("rejects alpha channel data with invalid dimensions", () => {
    const alpha = createAlphaChannel({ width: 2, height: 1 });
    expect(() => assertAlphaChannelData({ ...alpha, width: 0 }, "alpha")).toThrow(RangeError);
    expect(() => assertAlphaChannelData({ ...alpha, width: 1.5 }, "alpha")).toThrow(RangeError);
    expect(() => assertAlphaChannelData({ ...alpha, height: undefined }, "alpha")).toThrow(
      RangeError,
    );
  });

  it("rejects alpha channel data with the wrong channel count or format", () => {
    const alpha = createAlphaChannel({ width: 2, height: 1 });
    expect(() => assertAlphaChannelData({ ...alpha, channels: 4 }, "alpha")).toThrow(RangeError);
    expect(() => assertAlphaChannelData({ ...alpha, format: "rgba8" }, "alpha")).toThrow(TypeError);
  });

  it("rejects alpha channel data with a mismatched buffer length", () => {
    const alpha = createAlphaChannel({ width: 2, height: 1 });
    expect(() =>
      assertAlphaChannelData({ ...alpha, data: new Float32Array([0]) }, "alpha"),
    ).toThrow(RangeError);
  });

  it("rejects alpha channel data with non-finite or out-of-range values", () => {
    const alpha = createAlphaChannel({ width: 2, height: 1 });
    expect(() =>
      assertAlphaChannelData({ ...alpha, data: new Float32Array([0, Number.NaN]) }, "alpha"),
    ).toThrow(RangeError);
    expect(() =>
      assertAlphaChannelData({ ...alpha, data: new Float32Array([0, 1.5]) }, "alpha"),
    ).toThrow(RangeError);
    expect(() =>
      assertAlphaChannelData({ ...alpha, data: new Float32Array([0, -0.1]) }, "alpha"),
    ).toThrow(RangeError);
  });

  it("accepts valid foreground image data", () => {
    const foreground = createForegroundImage({
      width: 1,
      height: 1,
      data: new Float32Array([0.5, 0.5, 0.5]),
    });
    expect(assertForegroundImageData(foreground, "foreground")).toBe(foreground);
  });

  it("rejects foreground image data with the wrong channel count or format", () => {
    const foreground = createForegroundImage({ width: 1, height: 1 });
    expect(() => assertForegroundImageData({ ...foreground, channels: 4 }, "foreground")).toThrow(
      RangeError,
    );
    expect(() =>
      assertForegroundImageData({ ...foreground, format: "rgba8" }, "foreground"),
    ).toThrow(TypeError);
  });

  it("rejects foreground image data with a mismatched buffer length", () => {
    const foreground = createForegroundImage({ width: 1, height: 1 });
    expect(() =>
      assertForegroundImageData(
        { ...foreground, data: new Float32Array([0, 0, 0, 0]) },
        "foreground",
      ),
    ).toThrow(RangeError);
  });

  it("accepts valid linear RGB colors", () => {
    expect(assertLinearColor([1, 1, 1], "color")).toEqual([1, 1, 1]);
    expect(assertLinearColor([0, 0.5, 1], "color")).toEqual([0, 0.5, 1]);
  });

  it("rejects invalid linear RGB colors", () => {
    expect(() => assertLinearColor([1, 1], "color")).toThrow(TypeError);
    expect(() => assertLinearColor([1, 1, "1"], "color")).toThrow(TypeError);
    expect(() => assertLinearColor([1, 1, 1.5], "color")).toThrow(RangeError);
    expect(() => assertLinearColor([1, 1, Number.NaN], "color")).toThrow(RangeError);
    expect(() => assertLinearColor([1, 1, -0.5], "color")).toThrow(RangeError);
  });

  it("accepts matching dimensions and rejects mismatched ones", () => {
    const a = createAlphaChannel({ width: 2, height: 1 });
    const b = createAlphaChannel({ width: 2, height: 1 });
    const c = createAlphaChannel({ width: 3, height: 1 });
    expect(() => assertMatchingDimensions(a, b, "a", "b")).not.toThrow();
    expect(() => assertMatchingDimensions(a, c, "a", "c")).toThrow(RangeError);
  });

  it("accepts a well-formed metric context", () => {
    expect(() => assertMetricContext(createContext())).not.toThrow();
  });

  it("accepts a metric context with optional ground truth present", () => {
    const context = createContext({
      expectedAlpha: createAlphaChannel({ width: 4, height: 4 }),
      expectedForeground: createForegroundImage({ width: 4, height: 4 }),
    });
    expect(() => assertMetricContext(context)).not.toThrow();
  });

  it("rejects a metric context with missing required fields", () => {
    const withoutAlpha = { ...createContext() };
    delete withoutAlpha.actualAlpha;
    expect(() => assertMetricContext(withoutAlpha)).toThrow(TypeError);

    const withoutBackground = { ...createContext() };
    delete withoutBackground.backgroundA;
    expect(() => assertMetricContext(withoutBackground)).toThrow(TypeError);
  });

  it("rejects a metric context with an invalid optional field", () => {
    const context = createContext({
      expectedAlpha: createAlphaChannel({ width: 2, height: 2 }),
    });
    expect(() => assertMetricContext(context)).toThrow(RangeError);
  });
});

describe("benchmark metric helpers: stats", () => {
  it("computes sums, means, and maxima of known values", () => {
    const values = new Float32Array([1, 2, 3, 4]);
    expect(sum(values)).toBe(10);
    expect(mean(values)).toBe(2.5);
    expect(max(values)).toBe(4);
  });

  it("returns zero for the sum of an empty collection", () => {
    expect(sum(new Float32Array([]))).toBe(0);
  });

  it("throws on the mean or max of an empty collection", () => {
    expect(() => mean(new Float32Array([]))).toThrow(RangeError);
    expect(() => max(new Float32Array([]))).toThrow(RangeError);
  });

  it("is deterministic and does not mutate inputs", () => {
    const values = new Float32Array([0.25, 0.5, 0.75]);
    const snapshot = [...values];
    const first = { sum: sum(values), mean: mean(values), max: max(values) };
    const second = { sum: sum(values), mean: mean(values), max: max(values) };
    expect(second).toEqual(first);
    expect([...values]).toEqual(snapshot);
  });
});

describe("benchmark metric helpers: alpha-errors", () => {
  it("computes absolute errors, MAE, and max error for known values", () => {
    const actual = createAlphaChannel({
      width: 2,
      height: 1,
      data: new Float32Array([0.5, 1]),
    });
    const expected = createAlphaChannel({
      width: 2,
      height: 1,
      data: new Float32Array([0.25, 0.75]),
    });
    expect([...alphaAbsoluteErrors(actual, expected)]).toEqual([0.25, 0.25]);
    expect(alphaMeanAbsoluteError(actual, expected)).toBeCloseTo(0.25);
    expect(alphaMaxAbsoluteError(actual, expected)).toBeCloseTo(0.25);
    expect(alphaErrorStats(actual, expected)).toEqual({ mean: 0.25, max: 0.25 });
  });

  it("bounds the worst-case error at 1", () => {
    const actual = createAlphaChannel({
      width: 2,
      height: 1,
      data: new Float32Array([1, 0]),
    });
    const expected = createAlphaChannel({
      width: 2,
      height: 1,
      data: new Float32Array([0, 1]),
    });
    expect(alphaMeanAbsoluteError(actual, expected)).toBe(1);
    expect(alphaMaxAbsoluteError(actual, expected)).toBe(1);
  });

  it("throws when the channels have mismatched dimensions", () => {
    const actual = createAlphaChannel({ width: 2, height: 1 });
    const expected = createAlphaChannel({ width: 3, height: 1 });
    expect(() => alphaMeanAbsoluteError(actual, expected)).toThrow(RangeError);
  });

  it("is deterministic and does not mutate inputs", () => {
    const actual = createAlphaChannel({
      width: 2,
      height: 1,
      data: new Float32Array([0.1, 0.9]),
    });
    const expected = createAlphaChannel({
      width: 2,
      height: 1,
      data: new Float32Array([0.3, 0.6]),
    });
    const actualSnapshot = [...actual.data];
    const expectedSnapshot = [...expected.data];
    const first = alphaErrorStats(actual, expected);
    const second = alphaErrorStats(actual, expected);
    expect(second).toEqual(first);
    expect([...actual.data]).toEqual(actualSnapshot);
    expect([...expected.data]).toEqual(expectedSnapshot);
  });
});

describe("benchmark metric helpers: edge-pixels", () => {
  it("uses a tolerance justified by 8-bit quantization", () => {
    expect(DEFAULT_EDGE_TOLERANCE).toBe(1 / 255);
  });

  it("detects no edges in a uniform image", () => {
    const alpha = gridAlpha([
      [0.5, 0.5, 0.5],
      [0.5, 0.5, 0.5],
      [0.5, 0.5, 0.5],
    ]);
    const mask = detectEdgePixels(alpha);
    expect([...mask].every((value) => value === 0)).toBe(true);
    expect(countEdgePixels(mask)).toBe(0);
  });

  it("detects a hard vertical edge including the pixels on both sides", () => {
    const alpha = gridAlpha([
      [0, 1, 1],
      [0, 1, 1],
      [0, 1, 1],
    ]);
    const mask = detectEdgePixels(alpha);
    expect([...mask]).toEqual([1, 1, 0, 1, 1, 0, 1, 1, 0]);
    expect(countEdgePixels(mask)).toBe(6);
  });

  it("marks border pixels correctly", () => {
    const alpha = gridAlpha([[0, 1]]);
    expect([...detectEdgePixels(alpha)]).toEqual([1, 1]);
  });

  it("treats a difference exactly equal to the tolerance as not an edge", () => {
    const alpha = gridAlpha([[0, 0.01, 0.0201]]);
    expect([...detectEdgePixels(alpha, { tolerance: 0.01 })]).toEqual([0, 1, 1]);
  });

  it("rejects an invalid tolerance", () => {
    const alpha = gridAlpha([[0, 1]]);
    expect(() => detectEdgePixels(alpha, { tolerance: Number.NaN })).toThrow(RangeError);
    expect(() => detectEdgePixels(alpha, { tolerance: -0.1 })).toThrow(RangeError);
  });

  it("is deterministic and does not mutate inputs", () => {
    const alpha = gridAlpha([
      [0, 1],
      [1, 0],
    ]);
    const snapshot = [...alpha.data];
    const first = detectEdgePixels(alpha);
    const second = detectEdgePixels(alpha);
    expect([...second]).toEqual([...first]);
    expect([...alpha.data]).toEqual(snapshot);
  });
});

describe("benchmark metric helpers: color-distance", () => {
  it("computes known Euclidean distances", () => {
    expect(euclideanColorDistance([0, 0, 0], [0, 0, 0])).toBe(0);
    expect(euclideanColorDistance([0, 0, 0], [1, 0, 0])).toBe(1);
    expect(euclideanColorDistance([0, 0, 0], [1, 1, 1])).toBeCloseTo(Math.sqrt(3));
    expect(squaredColorDistance([1, 1, 1], [0.5, 0.5, 0.5])).toBeCloseTo(0.75);
  });

  it("normalizes distances by the mathematical RGB bound", () => {
    expect(normalizedColorDistance([0, 0, 0], [1, 1, 1])).toBe(1);
    expect(normalizedColorDistance([0, 0, 0], [1, 0, 0])).toBeCloseTo(1 / Math.sqrt(3));
    expect(normalizedColorDistance([0.5, 0.5, 0.5], [0.5, 0.5, 0.5])).toBe(0);
  });

  it("rejects invalid colors", () => {
    expect(() => euclideanColorDistance([1, 1], [0, 0, 0])).toThrow(TypeError);
    expect(() => euclideanColorDistance([0, 0, 0], [2, 0, 0])).toThrow(RangeError);
    expect(() => normalizedColorDistance([0, 0, 0], [0, 0, Number.NaN])).toThrow(RangeError);
  });

  it("is deterministic and does not mutate inputs", () => {
    const a = [0.1, 0.2, 0.3] as const;
    const b = [0.4, 0.5, 0.6] as const;
    expect(normalizedColorDistance(a, b)).toBe(normalizedColorDistance(a, b));
  });
});

describe("benchmark metric helpers: normalize", () => {
  it("clamps values to a bounded range", () => {
    expect(clamp(0.5, 0, 1)).toBe(0.5);
    expect(clamp(-1, 0, 1)).toBe(0);
    expect(clamp(2, 0, 1)).toBe(1);
  });

  it("converts bounded errors to scores with known values", () => {
    expect(errorToScore(0, 1)).toBe(1);
    expect(errorToScore(0.5, 1)).toBe(0.5);
    expect(errorToScore(1, 1)).toBe(0);
    expect(errorToScore(0.25, 0.5)).toBe(0.5);
  });

  it("clamps errors outside the domain", () => {
    expect(errorToScore(2, 1)).toBe(0);
    expect(errorToScore(-0.5, 1)).toBe(1);
  });

  it("rejects invalid error or bound values", () => {
    expect(() => errorToScore(Number.NaN, 1)).toThrow(RangeError);
    expect(() => errorToScore(0.5, 0)).toThrow(RangeError);
    expect(() => errorToScore(0.5, -1)).toThrow(RangeError);
    expect(() => errorToScore(0.5, Number.NaN)).toThrow(RangeError);
  });
});
