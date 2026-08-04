/**
 * @module
 *
 * Shared benchmark metric contract.
 *
 * This module defines the shape of a benchmark metric result. Concrete metric
 * implementations (alpha-accuracy, edge-preservation, halo-reduction,
 * background-estimation-error) will import this contract and return values that
 * satisfy it.
 *
 * A metric is deterministic: the same inputs and the same configuration must
 * always produce the same result. Metrics must never mutate their inputs.
 */

/**
 * @typedef {Object} BenchmarkMetricResult
 * @property {string} name - Metric identifier.
 * @property {number} score - Normalized score in [0, 1], where 1 is perfect.
 * @property {boolean} applicable - True when the metric could be computed for
 *   the case. False when required ground truth or reference data is missing.
 * @property {Record<string, number>} raw - Raw diagnostic values for human
 *   inspection and debugging.
 */

/**
 * @typedef {Object} BenchmarkMetricContext
 * @property {object} actualAlpha - The reconstructed alpha channel.
 * @property {object} actualForeground - The reconstructed foreground image.
 * @property {object} [expectedAlpha] - Ground-truth alpha channel, when available.
 * @property {object} [expectedForeground] - Ground-truth foreground image, when available.
 * @property {readonly [number, number, number]} backgroundA - Declared background A in linear RGB.
 * @property {readonly [number, number, number]} backgroundB - Declared background B in linear RGB.
 */

/**
 * @typedef {(context: BenchmarkMetricContext) => BenchmarkMetricResult} BenchmarkMetric
 */

/**
 * Construct a metric result while enforcing the contract.
 *
 * @param {string} name
 * @param {number} score
 * @param {Record<string, number>} raw
 * @param {boolean} [applicable]
 * @returns {BenchmarkMetricResult}
 * @throws {TypeError} When the name is not a string.
 * @throws {RangeError} When the score is outside [0, 1].
 */
export function createMetricResult(name, score, raw, applicable = true) {
  if (typeof name !== "string") {
    throw new TypeError("Metric name must be a string.");
  }

  if (!Number.isFinite(score) || score < 0 || score > 1) {
    throw new RangeError("Metric score must be a finite number in [0, 1].");
  }

  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new TypeError("Metric raw values must be a plain object.");
  }

  for (const value of Object.values(raw)) {
    if (!Number.isFinite(value)) {
      throw new RangeError("Metric raw values must be finite numbers.");
    }
  }

  return {
    name,
    score,
    applicable,
    raw,
  };
}

/**
 * Assert that an unknown value satisfies the metric result contract.
 *
 * @param {unknown} result
 * @returns {asserts result is BenchmarkMetricResult}
 * @throws {BenchmarkManifestError} When the contract is violated.
 */
export function assertMetricResult(result) {
  if (result === null || typeof result !== "object") {
    throw new TypeError("Metric result must be an object.");
  }

  const resultObject = /** @type {Record<string, unknown>} */ (result);

  if (typeof resultObject.name !== "string") {
    throw new TypeError("Metric result.name must be a string.");
  }

  if (
    typeof resultObject.score !== "number" ||
    !Number.isFinite(resultObject.score) ||
    resultObject.score < 0 ||
    resultObject.score > 1
  ) {
    throw new RangeError("Metric result.score must be a finite number in [0, 1].");
  }

  if (typeof resultObject.applicable !== "boolean") {
    throw new TypeError("Metric result.applicable must be a boolean.");
  }

  if (
    resultObject.raw === null ||
    typeof resultObject.raw !== "object" ||
    Array.isArray(resultObject.raw)
  ) {
    throw new TypeError("Metric result.raw must be a plain object.");
  }

  const rawObject = /** @type {Record<string, unknown>} */ (resultObject.raw);
  for (const [key, value] of Object.entries(rawObject)) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new RangeError(`Metric result.raw["${key}"] must be a finite number.`);
    }
  }
}
