/**
 * @module
 *
 * Edge preservation metric.
 *
 * Measures how well the reconstruction retains detail on the ground-truth
 * edge pixels. The edge region is defined exclusively by the expected alpha:
 *
 *   score = 1 - mean(|actualAlpha - expectedAlpha| over expected edge pixels)
 *
 * The mean absolute error over edge pixels is bounded by 1 because alpha
 * values live in [0, 1], so the score is mathematically confined to [0, 1]:
 * 1 is perfect edge preservation, 0 is the worst possible result.
 *
 * The metric is not applicable when `expectedAlpha` is missing or when the
 * expected alpha contains no edge pixels (there is no edge structure to
 * measure).
 */

import { alphaErrorStats } from "./helpers/alpha-errors.mjs";
import { countEdgePixels, detectEdgePixels } from "./helpers/edge-pixels.mjs";
import { errorToScore } from "./helpers/normalize.mjs";
import { assertAlphaChannelData, assertMatchingDimensions } from "./helpers/validate-inputs.mjs";
import { createMetricResult } from "./types.mjs";

/**
 * Stable metric identifier.
 */
export const EDGE_PRESERVATION_METRIC_NAME = "edge-preservation";

/**
 * Compute the edge preservation score for a benchmark case.
 *
 * @param {import("./types.mjs").BenchmarkMetricContext} context
 * @returns {import("./types.mjs").BenchmarkMetricResult}
 * @throws {TypeError} When a required input is malformed.
 * @throws {RangeError} When dimensions differ or values are out of range.
 */
export function edgePreservationMetric(context) {
  const actual = assertAlphaChannelData(context.actualAlpha, "actualAlpha");

  if (context.expectedAlpha === undefined || context.expectedAlpha === null) {
    return createMetricResult(EDGE_PRESERVATION_METRIC_NAME, 0, {}, false);
  }

  const expected = assertAlphaChannelData(context.expectedAlpha, "expectedAlpha");
  assertMatchingDimensions(actual, expected, "actualAlpha", "expectedAlpha");

  const edgeMask = detectEdgePixels(expected);
  const edgePixelCount = countEdgePixels(edgeMask);
  if (edgePixelCount === 0) {
    return createMetricResult(EDGE_PRESERVATION_METRIC_NAME, 0, {}, false);
  }

  let errorSum = 0;
  let errorMax = 0;
  for (let index = 0; index < edgeMask.length; index += 1) {
    if (edgeMask[index] === 0) {
      continue;
    }
    const error = Math.abs(actual.data[index] - expected.data[index]);
    errorSum += error;
    if (error > errorMax) {
      errorMax = error;
    }
  }

  const edgeMeanAbsoluteError = errorSum / edgePixelCount;
  const overall = alphaErrorStats(actual, expected);

  return createMetricResult(EDGE_PRESERVATION_METRIC_NAME, errorToScore(edgeMeanAbsoluteError, 1), {
    pixelCount: expected.width * expected.height,
    edgePixelCount,
    edgeMeanAbsoluteError,
    edgeMaxAbsoluteError: errorMax,
    overallMeanAbsoluteError: overall.mean,
  });
}
