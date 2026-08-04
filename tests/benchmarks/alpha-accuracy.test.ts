import { describe, expect, it } from "vitest";
import { createAlphaChannel, createContext, createForegroundImage } from "./test-context.js";

const TYPES_URL = new URL("../../benchmarks/metrics/types.mjs", import.meta.url).href;
const ALPHA_ACCURACY_URL = new URL("../../benchmarks/metrics/alpha-accuracy.mjs", import.meta.url)
  .href;

const { assertMetricResult } = await import(TYPES_URL);
const { ALPHA_ACCURACY_METRIC_NAME, alphaAccuracyMetric } = await import(ALPHA_ACCURACY_URL);

describe("alpha accuracy metric", () => {
  it("scores a perfect reconstruction at 1", () => {
    const alpha = createAlphaChannel({
      width: 2,
      height: 2,
      data: new Float32Array([0.5, 1, 0.25, 0.75]),
    });
    const result = alphaAccuracyMetric(createContext({ actualAlpha: alpha, expectedAlpha: alpha }));
    expect(result.name).toBe(ALPHA_ACCURACY_METRIC_NAME);
    expect(result.applicable).toBe(true);
    expect(result.score).toBe(1);
    expect(result.raw).toEqual({
      pixelCount: 4,
      meanAbsoluteError: 0,
      maxAbsoluteError: 0,
    });
  });

  it("scores a known mean absolute error", () => {
    const actual = createAlphaChannel({
      width: 2,
      height: 2,
      data: new Float32Array([0.5, 1, 0.25, 0.75]),
    });
    const expected = createAlphaChannel({
      width: 2,
      height: 2,
      data: new Float32Array([0.25, 0.75, 0, 0.5]),
    });
    const result = alphaAccuracyMetric(
      createContext({ actualAlpha: actual, expectedAlpha: expected }),
    );
    expect(result.score).toBeCloseTo(0.75);
    expect(result.raw.meanAbsoluteError).toBeCloseTo(0.25);
    expect(result.raw.maxAbsoluteError).toBeCloseTo(0.25);
  });

  it("scores the worst possible reconstruction at 0", () => {
    const actual = createAlphaChannel({
      width: 2,
      height: 2,
      data: new Float32Array([1, 1, 1, 1]),
    });
    const expected = createAlphaChannel({
      width: 2,
      height: 2,
      data: new Float32Array([0, 0, 0, 0]),
    });
    const result = alphaAccuracyMetric(
      createContext({ actualAlpha: actual, expectedAlpha: expected }),
    );
    expect(result.score).toBe(0);
  });

  it("reports applicable false when ground truth is missing", () => {
    const result = alphaAccuracyMetric(createContext());
    expect(result.applicable).toBe(false);
    expect(result.score).toBe(0);
    expect(result.raw).toEqual({});
  });

  it("reports applicable false when ground truth is null", () => {
    const result = alphaAccuracyMetric(createContext({ expectedAlpha: null }));
    expect(result.applicable).toBe(false);
  });

  it("satisfies the metric result contract", () => {
    const alpha = createAlphaChannel({
      width: 2,
      height: 2,
      data: new Float32Array([0.5, 1, 0.25, 0.75]),
    });
    const result = alphaAccuracyMetric(createContext({ actualAlpha: alpha, expectedAlpha: alpha }));
    expect(() => assertMetricResult(result)).not.toThrow();
  });

  it("throws on malformed inputs", () => {
    expect(() =>
      alphaAccuracyMetric(createContext({ expectedAlpha: undefined, actualAlpha: undefined })),
    ).toThrow(TypeError);
  });

  it("throws when actual and expected dimensions differ", () => {
    const actual = createAlphaChannel({ width: 2, height: 2 });
    const expected = createAlphaChannel({ width: 3, height: 2 });
    expect(() =>
      alphaAccuracyMetric(createContext({ actualAlpha: actual, expectedAlpha: expected })),
    ).toThrow(RangeError);
  });

  it("is deterministic and does not mutate inputs", () => {
    const actual = createAlphaChannel({
      width: 2,
      height: 2,
      data: new Float32Array([0.1, 0.9, 0.4, 0.6]),
    });
    const expected = createAlphaChannel({
      width: 2,
      height: 2,
      data: new Float32Array([0.2, 0.7, 0.5, 0.55]),
    });
    const context = createContext({
      actualAlpha: actual,
      actualForeground: createForegroundImage({ width: 2, height: 2 }),
      expectedAlpha: expected,
      expectedForeground: createForegroundImage({ width: 2, height: 2 }),
    });
    const contextSnapshot = structuredClone(context);

    const first = alphaAccuracyMetric(context);
    const second = alphaAccuracyMetric(context);

    expect(second).toEqual(first);
    expect(context).toEqual(contextSnapshot);
  });
});
