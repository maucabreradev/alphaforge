/**
 * @module
 *
 * Background estimation error metric.
 *
 * Measures how close an estimated background color is to the true background
 * color declared in the benchmark manifest.
 *
 * Phase 2 limitation: estimated background colors are not part of the Phase 1
 * metric context contract. The benchmark runner (Phase 3) will supply them,
 * and the metric will then compute:
 *
 *   score = 1 - mean(normalizedColorDistance(estimated, declared))
 *
 * over both backgrounds. Until the runner provides the required context, this
 * metric validates the context shape and always reports `applicable: false`
 * with score 0.
 */

import { assertMetricContext } from "./helpers/validate-inputs.mjs";
import { createMetricResult } from "./types.mjs";

/**
 * Stable metric identifier.
 */
export const BACKGROUND_ESTIMATION_ERROR_METRIC_NAME = "background-estimation-error";

/**
 * Compute the background estimation error score for a benchmark case.
 *
 * @param {import("./types.mjs").BenchmarkMetricContext} context
 * @returns {import("./types.mjs").BenchmarkMetricResult} Always not
 *   applicable in Phase 2.
 * @throws {TypeError} When the context is malformed.
 * @throws {RangeError} When a context value is out of range.
 */
export function backgroundEstimationErrorMetric(context) {
  assertMetricContext(context);
  return createMetricResult(BACKGROUND_ESTIMATION_ERROR_METRIC_NAME, 0, {}, false);
}
