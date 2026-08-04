/**
 * @module
 *
 * Score normalization for benchmark metrics.
 *
 * Every metric score is computed as:
 *
 *   score = 1 - clamp(error / maxError, 0, 1)
 *
 * where `maxError` is the exact mathematical bound of the error domain:
 *
 *   - alpha errors are bounded by 1 (alpha values live in [0, 1]);
 *   - linear RGB color distances are bounded by sqrt(3) (see
 *     `color-distance.mjs`) and are normalized to [0, 1] before scoring.
 *
 * A perfect result produces score 1 and the worst possible result produces
 * score 0. No arbitrary scaling factors or calibration constants are used.
 */

/**
 * Clamp a value to a bounded range.
 *
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number} The clamped value.
 */
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Convert a bounded error to a score in [0, 1].
 *
 * @param {number} error - The mean error, expected in [0, maxError].
 * @param {number} maxError - The exact mathematical bound of the error
 *   domain. Must be positive.
 * @returns {number} The score: 1 for zero error, 0 at or beyond the bound.
 * @throws {RangeError} When the error is non-finite or the bound is not a
 *   positive finite number.
 */
export function errorToScore(error, maxError) {
  if (!Number.isFinite(error)) {
    throw new RangeError("Metric error must be a finite number.");
  }
  if (!Number.isFinite(maxError) || maxError <= 0) {
    throw new RangeError("Metric error bound must be a positive finite number.");
  }
  return 1 - clamp(error / maxError, 0, 1);
}
