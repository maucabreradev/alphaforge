import { describe, expect, it } from "vitest";
import { createContext } from "./test-context.js";

const TYPES_URL = new URL("../../benchmarks/metrics/types.mjs", import.meta.url).href;
const BACKGROUND_ESTIMATION_URL = new URL(
  "../../benchmarks/metrics/background-estimation-error.mjs",
  import.meta.url,
).href;

const { assertMetricResult } = await import(TYPES_URL);
const { BACKGROUND_ESTIMATION_ERROR_METRIC_NAME, backgroundEstimationErrorMetric } = await import(
  BACKGROUND_ESTIMATION_URL
);

describe("background estimation error metric", () => {
  it("is not applicable until the runner provides estimated backgrounds", () => {
    const result = backgroundEstimationErrorMetric(createContext());
    expect(result.name).toBe(BACKGROUND_ESTIMATION_ERROR_METRIC_NAME);
    expect(result.applicable).toBe(false);
    expect(result.score).toBe(0);
    expect(result.raw).toEqual({});
  });

  it("is not applicable for any well-formed context in phase 2", () => {
    const result = backgroundEstimationErrorMetric(
      createContext({
        expectedAlpha: undefined,
        expectedForeground: undefined,
      }),
    );
    expect(result.applicable).toBe(false);
  });

  it("satisfies the metric result contract", () => {
    const result = backgroundEstimationErrorMetric(createContext());
    expect(() => assertMetricResult(result)).not.toThrow();
  });

  it("throws on a malformed context", () => {
    expect(() => backgroundEstimationErrorMetric(null)).toThrow(TypeError);
    expect(() => backgroundEstimationErrorMetric({})).toThrow(TypeError);
  });

  it("is deterministic", () => {
    const first = backgroundEstimationErrorMetric(createContext());
    const second = backgroundEstimationErrorMetric(createContext());
    expect(second).toEqual(first);
  });
});
