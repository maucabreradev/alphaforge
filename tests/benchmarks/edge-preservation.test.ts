import { describe, expect, it } from "vitest";
import { createAlphaChannel, createContext, createForegroundImage } from "./test-context.js";

const TYPES_URL = new URL("../../benchmarks/metrics/types.mjs", import.meta.url).href;
const EDGE_PRESERVATION_URL = new URL(
  "../../benchmarks/metrics/edge-preservation.mjs",
  import.meta.url,
).href;

const { assertMetricResult } = await import(TYPES_URL);
const { EDGE_PRESERVATION_METRIC_NAME, edgePreservationMetric } = await import(
  EDGE_PRESERVATION_URL
);

describe("edge preservation metric", () => {
  const expectedAlpha = () =>
    createAlphaChannel({
      width: 3,
      height: 3,
      data: new Float32Array([0, 1, 1, 0, 1, 1, 0, 1, 1]),
    });

  it("scores perfect edge preservation at 1", () => {
    const alpha = expectedAlpha();
    const result = edgePreservationMetric(
      createContext({ actualAlpha: alpha, expectedAlpha: alpha }),
    );
    expect(result.name).toBe(EDGE_PRESERVATION_METRIC_NAME);
    expect(result.applicable).toBe(true);
    expect(result.score).toBe(1);
    expect(result.raw).toEqual({
      pixelCount: 9,
      edgePixelCount: 6,
      edgeMeanAbsoluteError: 0,
      edgeMaxAbsoluteError: 0,
      overallMeanAbsoluteError: 0,
    });
  });

  it("scores a known error concentrated on the ground-truth edge", () => {
    const actual = createAlphaChannel({
      width: 3,
      height: 3,
      data: new Float32Array([0.5, 0.5, 1, 0.5, 0.5, 1, 0.5, 0.5, 1]),
    });
    const result = edgePreservationMetric(
      createContext({ actualAlpha: actual, expectedAlpha: expectedAlpha() }),
    );
    expect(result.raw.edgePixelCount).toBe(6);
    expect(result.raw.edgeMeanAbsoluteError).toBeCloseTo(0.5);
    expect(result.raw.edgeMaxAbsoluteError).toBeCloseTo(0.5);
    expect(result.raw.overallMeanAbsoluteError).toBeCloseTo(1 / 3);
    expect(result.score).toBeCloseTo(0.5);
  });

  it("reports applicable false when the expected alpha has no edges", () => {
    const actual = createAlphaChannel({
      width: 3,
      height: 3,
      data: new Float32Array([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]),
    });
    const uniform = createAlphaChannel({
      width: 3,
      height: 3,
      data: new Float32Array([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]),
    });
    const result = edgePreservationMetric(
      createContext({ actualAlpha: actual, expectedAlpha: uniform }),
    );
    expect(result.applicable).toBe(false);
    expect(result.score).toBe(0);
    expect(result.raw).toEqual({});
  });

  it("reports applicable false when ground truth is missing or null", () => {
    expect(edgePreservationMetric(createContext()).applicable).toBe(false);
    expect(edgePreservationMetric(createContext({ expectedAlpha: null })).applicable).toBe(false);
  });

  it("satisfies the metric result contract", () => {
    const alpha = expectedAlpha();
    const result = edgePreservationMetric(
      createContext({ actualAlpha: alpha, expectedAlpha: alpha }),
    );
    expect(() => assertMetricResult(result)).not.toThrow();
  });

  it("throws when actual and expected dimensions differ", () => {
    const actual = createAlphaChannel({ width: 2, height: 2 });
    const expected = createAlphaChannel({ width: 3, height: 2 });
    expect(() =>
      edgePreservationMetric(createContext({ actualAlpha: actual, expectedAlpha: expected })),
    ).toThrow(RangeError);
  });

  it("is deterministic and does not mutate inputs", () => {
    const actual = createAlphaChannel({
      width: 3,
      height: 3,
      data: new Float32Array([0.2, 0.8, 1, 0.2, 0.8, 1, 0.2, 0.8, 1]),
    });
    const expected = expectedAlpha();
    const context = createContext({
      actualAlpha: actual,
      actualForeground: createForegroundImage({ width: 3, height: 3 }),
      expectedAlpha: expected,
      expectedForeground: createForegroundImage({ width: 3, height: 3 }),
    });
    const contextSnapshot = structuredClone(context);

    const first = edgePreservationMetric(context);
    const second = edgePreservationMetric(context);

    expect(second).toEqual(first);
    expect(context).toEqual(contextSnapshot);
  });
});
