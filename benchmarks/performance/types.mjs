/**
 * @module
 *
 * Shared performance baseline data model.
 *
 * Defines the schemas of the measured performance report (produced by
 * `measure.mjs`) and the committed performance baseline (derived by
 * `baseline.mjs` and consumed by `compare.mjs`).
 *
 * The performance subsystem is purely observational (ADR-021): it measures
 * the wall-clock execution time of the benchmark runner and compares it
 * against the project's official reference baseline. It never influences
 * benchmark execution, deterministic benchmark reports, benchmark quality
 * evaluation, or golden regression results.
 *
 * A measured performance report is a JSON object:
 *
 *   {
 *     "performanceVersion": "1.0.0",
 *     "suite": "alphaforge-synthetic-benchmark-suite",
 *     "cases": [
 *       { "id": "simple-disc", "status": "passed", "durationMs": 42 }
 *     ],
 *     "totalDurationMs": 1234,
 *     "environment": {
 *       "nodeVersion": "v22.x",
 *       "platform": "linux",
 *       "arch": "x64"
 *     }
 *   }
 *
 * A performance baseline is a committed JSON object:
 *
 *   {
 *     "version": "1.0.0",
 *     "suite": "alphaforge-synthetic-benchmark-suite",
 *     "reference": {
 *       "nodeVersion": "v22.x",
 *       "platform": "linux",
 *       "arch": "x64"
 *     },
 *     "cases": [
 *       { "id": "simple-disc", "durationMs": 42 }
 *     ]
 *   }
 *
 * Durations are rounded to whole milliseconds so small environment noise does
 * not turn into false regressions; the comparison model is defined in
 * `thresholds.mjs` and `compare.mjs`.
 */

/**
 * Version of the measured performance report schema. Bump when the report
 * structure changes in a way that invalidates previously measured reports.
 *
 * @type {string}
 */
export const PERFORMANCE_SCHEMA_VERSION = "1.0.0";

/**
 * Version of the committed performance baseline schema. Bump when the
 * baseline structure changes in a way that invalidates previously committed
 * baselines.
 *
 * @type {string}
 */
export const PERFORMANCE_BASELINE_VERSION = "1.0.0";

/**
 * Round a duration in milliseconds to a whole millisecond.
 *
 * @param {number} durationMs - Finite non-negative duration.
 * @returns {number} The duration rounded to the nearest millisecond.
 */
export function roundDuration(durationMs) {
  return Math.round(durationMs);
}

/**
 * Typed error for invalid performance reports, baselines, and performance
 * pipeline failures.
 */
export class PerformanceError extends Error {
  /**
   * @param {string} message
   * @param {Record<string, unknown>} [context]
   */
  constructor(message, context = {}) {
    super(message);
    this.name = "PerformanceError";
    this.context = context;
  }
}

/**
 * Assert that an unknown value satisfies the measured performance report
 * schema.
 *
 * @param {unknown} report
 * @returns {asserts report is object}
 * @throws {PerformanceError} When the schema is violated.
 */
export function assertPerformanceReport(report) {
  if (report === null || typeof report !== "object" || Array.isArray(report)) {
    throw new PerformanceError("Performance report must be a JSON object.");
  }

  const root = /** @type {Record<string, unknown>} */ (report);

  if (typeof root.performanceVersion !== "string") {
    throw new PerformanceError("Performance report performanceVersion must be a string.");
  }

  if (typeof root.suite !== "string") {
    throw new PerformanceError("Performance report suite must be a string.");
  }

  if (!Array.isArray(root.cases)) {
    throw new PerformanceError("Performance report cases must be an array.");
  }

  for (const [index, entry] of root.cases.entries()) {
    assertMeasuredCase(entry, `cases[${index}]`);
  }

  assertDuration(root.totalDurationMs, "totalDurationMs");

  if (
    root.environment === null ||
    typeof root.environment !== "object" ||
    Array.isArray(root.environment)
  ) {
    throw new PerformanceError("Performance report environment must be an object.");
  }

  const environment = /** @type {Record<string, unknown>} */ (root.environment);
  if (typeof environment.nodeVersion !== "string") {
    throw new PerformanceError("Performance report environment.nodeVersion must be a string.");
  }
  if (typeof environment.platform !== "string") {
    throw new PerformanceError("Performance report environment.platform must be a string.");
  }
  if (typeof environment.arch !== "string") {
    throw new PerformanceError("Performance report environment.arch must be a string.");
  }
}

/**
 * Assert that an unknown value satisfies a measured performance case.
 *
 * @param {unknown} entry
 * @param {string} path - Location for error messages, e.g. "cases[3]".
 * @throws {PerformanceError} When the case entry is malformed.
 */
function assertMeasuredCase(entry, path) {
  if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
    throw new PerformanceError(`Performance ${path} must be an object.`);
  }

  const caseObject = /** @type {Record<string, unknown>} */ (entry);

  if (typeof caseObject.id !== "string") {
    throw new PerformanceError(`Performance ${path}.id must be a string.`);
  }
  if (typeof caseObject.status !== "string") {
    throw new PerformanceError(`Performance ${path}.status must be a string.`);
  }
  assertDuration(caseObject.durationMs, `${path}.durationMs`);
}

/**
 * Assert that an unknown value is a finite non-negative duration.
 *
 * @param {unknown} value
 * @param {string} path - Location for error messages.
 * @throws {PerformanceError} When the value is not a valid duration.
 */
function assertDuration(value, path) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new PerformanceError(`Performance ${path} must be a finite non-negative number.`);
  }
}

/**
 * Assert that an unknown value satisfies the committed performance baseline
 * schema.
 *
 * @param {unknown} baseline
 * @returns {asserts baseline is object}
 * @throws {PerformanceError} When the schema is violated.
 */
export function assertPerformanceBaseline(baseline) {
  if (baseline === null || typeof baseline !== "object" || Array.isArray(baseline)) {
    throw new PerformanceError("Performance baseline must be a JSON object.");
  }

  const root = /** @type {Record<string, unknown>} */ (baseline);

  if (typeof root.version !== "string") {
    throw new PerformanceError("Performance baseline version must be a string.");
  }
  if (root.version !== PERFORMANCE_BASELINE_VERSION) {
    throw new PerformanceError(
      `Unsupported performance baseline schema version "${String(root.version)}". ` +
        `Expected "${PERFORMANCE_BASELINE_VERSION}".`,
    );
  }

  if (typeof root.suite !== "string") {
    throw new PerformanceError("Performance baseline suite must be a string.");
  }

  if (
    root.reference === null ||
    typeof root.reference !== "object" ||
    Array.isArray(root.reference)
  ) {
    throw new PerformanceError("Performance baseline reference must be an object.");
  }

  const reference = /** @type {Record<string, unknown>} */ (root.reference);
  if (typeof reference.nodeVersion !== "string") {
    throw new PerformanceError("Performance baseline reference.nodeVersion must be a string.");
  }
  if (typeof reference.platform !== "string") {
    throw new PerformanceError("Performance baseline reference.platform must be a string.");
  }
  if (typeof reference.arch !== "string") {
    throw new PerformanceError("Performance baseline reference.arch must be a string.");
  }

  if (!Array.isArray(root.cases)) {
    throw new PerformanceError("Performance baseline cases must be an array.");
  }

  for (const [index, entry] of root.cases.entries()) {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
      throw new PerformanceError(`Performance baseline cases[${index}] must be an object.`);
    }

    const caseObject = /** @type {Record<string, unknown>} */ (entry);
    if (typeof caseObject.id !== "string") {
      throw new PerformanceError(`Performance baseline cases[${index}].id must be a string.`);
    }
    assertDuration(caseObject.durationMs, `cases[${index}].durationMs`);
  }
}
