/**
 * @module
 *
 * Halo reduction metric.
 *
 * Measures background color spill on the reconstructed foreground at
 * semi-transparent edge pixels. The halo region is defined exclusively by
 * the ground-truth expected alpha: a pixel is a halo pixel when it lies on
 * the expected alpha edge and its expected alpha is strictly between 0 and
 * 1.
 *
 * The score is the complement of the mean normalized linear RGB distance
 * between the actual and expected foreground over the halo pixels:
 *
 *   score = 1 - mean(normalizedColorDistance(actual, expected) over halo)
 *
 * Linear RGB channels are bounded in [0, 1], so the Euclidean distance is
 * bounded by sqrt(3) and the normalized distance by 1. The score is
 * therefore mathematically confined to [0, 1]: 1 means no color error at the
 * halo pixels, 0 means the maximum possible spill everywhere in the halo
 * region.
 *
 * The metric is not applicable when `expectedAlpha` or `expectedForeground`
 * is missing, or when the expected alpha contains no semi-transparent edge
 * pixels.
 */

import { normalizedColorDistance } from "./helpers/color-distance.mjs";
import { countEdgePixels, detectEdgePixels } from "./helpers/edge-pixels.mjs";
import { errorToScore } from "./helpers/normalize.mjs";
import {
  assertAlphaChannelData,
  assertForegroundImageData,
  assertMatchingDimensions,
} from "./helpers/validate-inputs.mjs";
import { createMetricResult } from "./types.mjs";

/**
 * Stable metric identifier.
 */
export const HALO_REDUCTION_METRIC_NAME = "halo-reduction";

/**
 * Compute the halo reduction score for a benchmark case.
 *
 * @param {import("./types.mjs").BenchmarkMetricContext} context
 * @returns {import("./types.mjs").BenchmarkMetricResult}
 * @throws {TypeError} When a required input is malformed.
 * @throws {RangeError} When dimensions differ or values are out of range.
 */
export function haloReductionMetric(context) {
  const actualAlpha = assertAlphaChannelData(context.actualAlpha, "actualAlpha");
  const actualForeground = assertForegroundImageData(context.actualForeground, "actualForeground");

  if (
    context.expectedAlpha === undefined ||
    context.expectedAlpha === null ||
    context.expectedForeground === undefined ||
    context.expectedForeground === null
  ) {
    return createMetricResult(HALO_REDUCTION_METRIC_NAME, 0, {}, false);
  }

  const expectedAlpha = assertAlphaChannelData(context.expectedAlpha, "expectedAlpha");
  const expectedForeground = assertForegroundImageData(
    context.expectedForeground,
    "expectedForeground",
  );
  assertMatchingDimensions(actualAlpha, expectedAlpha, "actualAlpha", "expectedAlpha");
  assertMatchingDimensions(
    actualForeground,
    expectedForeground,
    "actualForeground",
    "expectedForeground",
  );

  const edgeMask = detectEdgePixels(expectedAlpha);
  let haloPixelCount = 0;
  let distanceSum = 0;
  let distanceMax = 0;

  for (let index = 0; index < edgeMask.length; index += 1) {
    if (edgeMask[index] === 0) {
      continue;
    }
    const alpha = expectedAlpha.data[index];
    if (alpha <= 0 || alpha >= 1) {
      continue;
    }

    const colorOffset = index * 3;
    const distance = normalizedColorDistance(
      [
        actualForeground.data[colorOffset],
        actualForeground.data[colorOffset + 1],
        actualForeground.data[colorOffset + 2],
      ],
      [
        expectedForeground.data[colorOffset],
        expectedForeground.data[colorOffset + 1],
        expectedForeground.data[colorOffset + 2],
      ],
    );

    haloPixelCount += 1;
    distanceSum += distance;
    if (distance > distanceMax) {
      distanceMax = distance;
    }
  }

  if (haloPixelCount === 0) {
    return createMetricResult(HALO_REDUCTION_METRIC_NAME, 0, {}, false);
  }

  const meanDistance = distanceSum / haloPixelCount;
  return createMetricResult(HALO_REDUCTION_METRIC_NAME, errorToScore(meanDistance, 1), {
    pixelCount: expectedAlpha.width * expectedAlpha.height,
    haloPixelCount,
    meanNormalizedColorDistance: meanDistance,
    maxNormalizedColorDistance: distanceMax,
  });
}
