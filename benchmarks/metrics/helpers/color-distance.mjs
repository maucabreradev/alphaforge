/**
 * @module
 *
 * Linear RGB color distance helpers for benchmark metrics.
 *
 * Linear RGB channels are bounded in [0, 1], so the Euclidean distance
 * between two colors is bounded by sqrt(3), the length of the cube diagonal.
 * `normalizedColorDistance` divides by that mathematical bound, producing
 * values in [0, 1] without any calibration constant.
 */

import { assertLinearColor } from "./validate-inputs.mjs";

/**
 * The maximum Euclidean distance between two linear RGB colors in [0, 1]^3.
 * This is the exact diagonal length of the unit color cube: sqrt(1^2 + 1^2 +
 * 1^2).
 */
export const MAX_LINEAR_RGB_DISTANCE = Math.sqrt(3);

/**
 * Compute the squared Euclidean distance between two linear RGB colors.
 *
 * @param {readonly [number, number, number]} first
 * @param {readonly [number, number, number]} second
 * @returns {number} The squared distance in [0, 3].
 * @throws {TypeError} When an input is not a three-element array.
 * @throws {RangeError} When a channel is non-finite or outside [0, 1].
 */
export function squaredColorDistance(first, second) {
  assertLinearColor(first, "first");
  assertLinearColor(second, "second");

  let squared = 0;
  for (let channel = 0; channel < 3; channel += 1) {
    const difference = first[channel] - second[channel];
    squared += difference * difference;
  }
  return squared;
}

/**
 * Compute the Euclidean distance between two linear RGB colors.
 *
 * @param {readonly [number, number, number]} first
 * @param {readonly [number, number, number]} second
 * @returns {number} The distance in [0, sqrt(3)].
 * @throws {TypeError} When an input is not a three-element array.
 * @throws {RangeError} When a channel is non-finite or outside [0, 1].
 */
export function euclideanColorDistance(first, second) {
  return Math.sqrt(squaredColorDistance(first, second));
}

/**
 * Compute the Euclidean distance between two linear RGB colors normalized to
 * [0, 1] by the mathematical color cube bound.
 *
 * @param {readonly [number, number, number]} first
 * @param {readonly [number, number, number]} second
 * @returns {number} The normalized distance in [0, 1].
 * @throws {TypeError} When an input is not a three-element array.
 * @throws {RangeError} When a channel is non-finite or outside [0, 1].
 */
export function normalizedColorDistance(first, second) {
  return euclideanColorDistance(first, second) / MAX_LINEAR_RGB_DISTANCE;
}
