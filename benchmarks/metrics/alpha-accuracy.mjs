/**
 * @module
 *
 * Alpha accuracy metric.
 *
 * Measures how close the reconstructed alpha channel is to the ground-truth
 * alpha channel. The score is the complement of the mean absolute error:
 *
 *   score = 1 - MAE(actualAlpha, expectedAlpha)
 *
 * Alpha values are bounded in [0, 1], so the MAE is bounded by 1 and the
 * score is mathematically confined to [0, 1]: 1 is perfect, 0 is the worst
 * possible reconstruction.
 *
 * The metric requires ground-truth alpha. When `expectedAlpha` is missing it
 * is not applicable and returns score 0 with `applicable: false`.
 */

import { alphaErrorStats } from "./helpers/alpha-errors.mjs";
import { errorToScore } from "./helpers/normalize.mjs";
import { assertAlphaChannelData, assertMatchingDimensions } from "./helpers/validate-inputs.mjs";
import { createMetricResult } from "./types.mjs";

/**
 * Stable metric identifier.
 */
export const ALPHA_ACCURACY_METRIC_NAME = "alpha-accuracy";

/**
 * Compute the alpha accuracy score for a benchmark case.
 *
 * @param {import("./types.mjs").BenchmarkMetricContext} context
 * @returns {import("./types.mjs").BenchmarkMetricResult}
 * @throws {TypeError} When a required input is malformed.
 * @throws {RangeError} When dimensions differ or values are out of range.
 */
export function alphaAccuracyMetric(context) {
  const actual = assertAlphaChannelData(context.actualAlpha, "actualAlpha");

  if (context.expectedAlpha === undefined || context.expectedAlpha === null) {
    return createMetricResult(ALPHA_ACCURACY_METRIC_NAME, 0, {}, false);
  }

  const expected = assertAlphaChannelData(context.expectedAlpha, "expectedAlpha");
  assertMatchingDimensions(actual, expected, "actualAlpha", "expectedAlpha");

  const errors = alphaErrorStats(actual, expected);
  return createMetricResult(ALPHA_ACCURACY_METRIC_NAME, errorToScore(errors.mean, 1), {
    pixelCount: actual.width * actual.height,
    meanAbsoluteError: errors.mean,
    maxAbsoluteError: errors.max,
  });
}
