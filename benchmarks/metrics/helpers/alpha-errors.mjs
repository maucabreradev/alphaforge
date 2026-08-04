/**
 * @module
 *
 * Per-pixel alpha error computation for benchmark metrics.
 *
 * Alpha channels hold values in [0, 1], so every per-pixel absolute error is
 * bounded by 1. Metrics use that mathematical bound for score normalization.
 *
 * All functions are pure and never mutate their inputs.
 */

import { mean, max } from "./stats.mjs";
import { assertAlphaChannelData, assertMatchingDimensions } from "./validate-inputs.mjs";

/**
 * Compute the per-pixel absolute alpha error between two channels.
 *
 * @param {object} actual - The reconstructed alpha channel.
 * @param {object} expected - The ground-truth alpha channel.
 * @returns {Float32Array} Per-pixel |actual - expected| values.
 * @throws {TypeError} When an input is not a valid alpha channel.
 * @throws {RangeError} When the channels have mismatched dimensions.
 */
export function alphaAbsoluteErrors(actual, expected) {
  assertAlphaChannelData(actual, "actual");
  assertAlphaChannelData(expected, "expected");
  assertMatchingDimensions(actual, expected, "actual", "expected");

  const errors = new Float32Array(actual.width * actual.height);
  for (let index = 0; index < errors.length; index += 1) {
    errors[index] = Math.abs(actual.data[index] - expected.data[index]);
  }
  return errors;
}

/**
 * Compute the mean absolute alpha error between two channels.
 *
 * @param {object} actual - The reconstructed alpha channel.
 * @param {object} expected - The ground-truth alpha channel.
 * @returns {number} The mean absolute error in [0, 1].
 * @throws {TypeError} When an input is not a valid alpha channel.
 * @throws {RangeError} When the channels have mismatched dimensions.
 */
export function alphaMeanAbsoluteError(actual, expected) {
  return mean(alphaAbsoluteErrors(actual, expected));
}

/**
 * Compute the maximum absolute alpha error between two channels.
 *
 * @param {object} actual - The reconstructed alpha channel.
 * @param {object} expected - The ground-truth alpha channel.
 * @returns {number} The maximum absolute error in [0, 1].
 * @throws {TypeError} When an input is not a valid alpha channel.
 * @throws {RangeError} When the channels have mismatched dimensions.
 */
export function alphaMaxAbsoluteError(actual, expected) {
  return max(alphaAbsoluteErrors(actual, expected));
}

/**
 * Compute mean and max absolute alpha errors in a single pass.
 *
 * @param {object} actual - The reconstructed alpha channel.
 * @param {object} expected - The ground-truth alpha channel.
 * @returns {{ mean: number, max: number }} The error statistics.
 * @throws {TypeError} When an input is not a valid alpha channel.
 * @throws {RangeError} When the channels have mismatched dimensions.
 */
export function alphaErrorStats(actual, expected) {
  const errors = alphaAbsoluteErrors(actual, expected);
  return {
    mean: mean(errors),
    max: max(errors),
  };
}
