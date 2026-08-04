/**
 * @module
 *
 * Deterministic statistical helpers for benchmark metrics.
 *
 * All functions are pure: identical inputs always produce identical outputs
 * and inputs are never mutated. Functions expect finite numeric values.
 */

/**
 * Sum a collection of numbers.
 *
 * @param {ArrayLike<number>} values
 * @returns {number} The sum. An empty collection sums to 0.
 */
export function sum(values) {
  let total = 0;
  for (let index = 0; index < values.length; index += 1) {
    total += values[index];
  }
  return total;
}

/**
 * Compute the arithmetic mean of a collection of numbers.
 *
 * @param {ArrayLike<number>} values
 * @returns {number} The mean.
 * @throws {RangeError} When the collection is empty.
 */
export function mean(values) {
  if (values.length === 0) {
    throw new RangeError("Cannot compute the mean of an empty collection.");
  }
  return sum(values) / values.length;
}

/**
 * Compute the maximum of a collection of numbers.
 *
 * @param {ArrayLike<number>} values
 * @returns {number} The maximum.
 * @throws {RangeError} When the collection is empty.
 */
export function max(values) {
  if (values.length === 0) {
    throw new RangeError("Cannot compute the max of an empty collection.");
  }

  let maximum = values[0];
  for (let index = 1; index < values.length; index += 1) {
    if (values[index] > maximum) {
      maximum = values[index];
    }
  }
  return maximum;
}
