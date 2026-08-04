/**
 * @module
 *
 * Shared golden regression data model.
 *
 * This module defines the golden baseline schema (ADR-021) and the validation
 * used by the extractor (which produces golden files) and the comparator
 * (which consumes them). Golden files contain only stable comparison data:
 * metric scores and their tolerances. They never contain environment
 * information, paths, timestamps, or execution metadata.
 *
 * A golden baseline is a JSON object:
 *
 *   {
 *     "version": "1.0.0",
 *     "suite": "alphaforge-synthetic-benchmark-suite",
 *     "cases": [
 *       {
 *         "id": "simple-disc",
 *         "metrics": {
 *           "alpha-accuracy": { "score": 0.9998, "tolerance": 0.005 }
 *         }
 *       }
 *     ]
 *   }
 *
 * Metric names are the exact names emitted by the benchmark report; there is
 * no mapping layer between golden names and report names.
 */

/**
 * Version of the golden schema. Bump when the golden structure changes in a
 * way that invalidates previously stored baselines.
 *
 * @type {string}
 */
export const GOLDEN_SCHEMA_VERSION = "1.0.0";

/**
 * Number of decimal places stored for golden scores.
 *
 * Golden scores are rounded (not truncated) to this precision. The goal is
 * regression detection, not floating point identity: storing full-precision
 * scores would turn environment noise into false regressions (ADR-021).
 *
 * @type {number}
 */
export const GOLDEN_SCORE_PRECISION = 4;

/**
 * Round a score to the golden storage precision.
 *
 * @param {number} score - Finite score in [0, 1].
 * @returns {number} The score rounded to 4 decimal places.
 */
export function roundScore(score) {
  const factor = 10 ** GOLDEN_SCORE_PRECISION;
  return Math.round(score * factor) / factor;
}

/**
 * Typed error for invalid golden baselines and golden pipeline failures.
 */
export class GoldenError extends Error {
  /**
   * @param {string} message
   * @param {Record<string, unknown>} [context]
   */
  constructor(message, context = {}) {
    super(message);
    this.name = "GoldenError";
    this.context = context;
  }
}

/**
 * Assert that an unknown value satisfies the golden baseline schema.
 *
 * @param {unknown} golden
 * @returns {asserts golden is object}
 * @throws {GoldenError} When the schema is violated.
 */
export function assertGoldenBaseline(golden) {
  if (golden === null || typeof golden !== "object" || Array.isArray(golden)) {
    throw new GoldenError("Golden baseline must be a JSON object.");
  }

  const root = /** @type {Record<string, unknown>} */ (golden);

  if (typeof root.version !== "string") {
    throw new GoldenError("Golden baseline version must be a string.");
  }
  if (root.version !== GOLDEN_SCHEMA_VERSION) {
    throw new GoldenError(
      `Unsupported golden schema version "${String(root.version)}". ` +
        `Expected "${GOLDEN_SCHEMA_VERSION}".`,
    );
  }

  if (typeof root.suite !== "string") {
    throw new GoldenError("Golden baseline suite must be a string.");
  }

  if (!Array.isArray(root.cases)) {
    throw new GoldenError("Golden baseline cases must be an array.");
  }

  for (const [index, entry] of root.cases.entries()) {
    assertGoldenCase(entry, `cases[${index}]`);
  }
}

/**
 * Assert that an unknown value satisfies a golden case entry.
 *
 * @param {unknown} entry
 * @param {string} path - Location for error messages, e.g. "cases[3]".
 * @throws {GoldenError} When the case entry is malformed.
 */
function assertGoldenCase(entry, path) {
  if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
    throw new GoldenError(`Golden ${path} must be an object.`);
  }

  const caseObject = /** @type {Record<string, unknown>} */ (entry);

  if (typeof caseObject.id !== "string") {
    throw new GoldenError(`Golden ${path}.id must be a string.`);
  }

  if (
    caseObject.metrics === null ||
    typeof caseObject.metrics !== "object" ||
    Array.isArray(caseObject.metrics)
  ) {
    throw new GoldenError(`Golden ${path}.metrics must be an object.`);
  }

  const metrics = /** @type {Record<string, unknown>} */ (caseObject.metrics);
  for (const [metricName, metricEntry] of Object.entries(metrics)) {
    assertGoldenMetric(metricEntry, `${path}.metrics["${metricName}"]`);
  }
}

/**
 * Assert that an unknown value satisfies a golden metric entry.
 *
 * @param {unknown} entry
 * @param {string} path - Location for error messages.
 * @throws {GoldenError} When the metric entry is malformed.
 */
function assertGoldenMetric(entry, path) {
  if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
    throw new GoldenError(`Golden ${path} must be an object with score and tolerance.`);
  }

  const metricObject = /** @type {Record<string, unknown>} */ (entry);

  if (
    typeof metricObject.score !== "number" ||
    !Number.isFinite(metricObject.score) ||
    metricObject.score < 0 ||
    metricObject.score > 1
  ) {
    throw new GoldenError(`Golden ${path}.score must be a finite number in [0, 1].`);
  }

  if (
    typeof metricObject.tolerance !== "number" ||
    !Number.isFinite(metricObject.tolerance) ||
    metricObject.tolerance <= 0
  ) {
    throw new GoldenError(`Golden ${path}.tolerance must be a finite number greater than 0.`);
  }
}
