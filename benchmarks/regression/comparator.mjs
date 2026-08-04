/**
 * @module
 *
 * Golden regression comparison engine.
 *
 * Compares the metric scores of a benchmark report against a golden baseline
 * (ADR-021). The comparator is deterministic, pure, and independent of the
 * public API, `src/`, the fixture generators, and the runner: it reads plain
 * JSON-shaped inputs and returns a plain result object.
 *
 * Classification of a golden metric entry, with `warningMargin` equal to the
 * entry tolerance:
 *
 * - PASS     — `actual >= baseline - tolerance`
 * - WARNING  — `baseline - 2*tolerance <= actual < baseline - tolerance`
 * - FAIL     — `actual < baseline - 2*tolerance`
 *
 * A golden case absent from the report is a FAIL, and a golden metric missing
 * from a present case (including a case that failed execution and therefore
 * carries no metrics) is a FAIL: a case or metric that disappeared is a
 * regression. Report entries without a golden baseline are `unbaselined` and
 * informational only.
 */

import { GoldenError, assertGoldenBaseline, roundScore } from "./types.mjs";

/**
 * Classify a single score comparison.
 *
 * @param {number} baseline - Stored golden score in [0, 1].
 * @param {number} actual - Measured score in [0, 1].
 * @param {number} tolerance - Accepted degradation, greater than 0.
 * @returns {"pass" | "warning" | "fail"}
 * @throws {TypeError} When inputs are not finite numbers or the tolerance is
 *   not positive.
 */
export function classifyScore(baseline, actual, tolerance) {
  if (
    !Number.isFinite(baseline) ||
    !Number.isFinite(actual) ||
    !Number.isFinite(tolerance) ||
    tolerance <= 0
  ) {
    throw new TypeError("classifyScore requires finite baseline, actual, and positive tolerance.");
  }

  const accepted = baseline - tolerance;
  if (actual >= accepted) {
    return "pass";
  }
  if (actual >= accepted - tolerance) {
    return "warning";
  }
  return "fail";
}

/**
 * Compare a benchmark report against a golden baseline.
 *
 * @param {{ golden: unknown; report: unknown }} inputs
 * @returns {{
 *   status: "passed" | "warning" | "failed";
 *   summary: {
 *     compared: number;
 *     passed: number;
 *     warnings: number;
 *     failed: number;
 *     missingCases: number;
 *     missingMetrics: number;
 *     unbaselined: number;
 *   };
 *   regressions: Array<{ case: string; metric: string; baseline: number; actual: number; delta: number }>;
 *   warnings: Array<{ case: string; metric: string; baseline: number; actual: number; delta: number }>;
 *   missingCases: string[];
 *   missingMetrics: Array<{ case: string; metric: string; baseline: number }>;
 *   unbaselined: Array<{ case: string; metric: string; actual: number }>;
 * }}
 * @throws {GoldenError} When the golden baseline or the report shape is
 *   malformed.
 */
export function compareReportToGolden({ golden, report }) {
  assertGoldenBaseline(golden);
  assertReportShape(report);

  const goldenCases = new Map(golden.cases.map((case_) => [case_.id, case_]));
  const reportCases = new Map(report.results.cases.map((case_) => [case_.id, case_]));

  const regressions = [];
  const warnings = [];
  const missingCases = [];
  const missingMetrics = [];
  let passed = 0;

  for (const goldenCase of golden.cases) {
    const reportCase = reportCases.get(goldenCase.id);
    if (reportCase === undefined) {
      missingCases.push(goldenCase.id);
      continue;
    }

    for (const [metricName, goldenMetric] of Object.entries(goldenCase.metrics)) {
      const reportMetric = reportCase.metrics.find(
        (metric) => metric.name === metricName && metric.applicable === true,
      );

      if (reportMetric === undefined) {
        missingMetrics.push({
          case: goldenCase.id,
          metric: metricName,
          baseline: goldenMetric.score,
        });
        continue;
      }

      const classification = classifyScore(
        goldenMetric.score,
        reportMetric.score,
        goldenMetric.tolerance,
      );
      const entry = {
        case: goldenCase.id,
        metric: metricName,
        baseline: roundScore(goldenMetric.score),
        actual: roundScore(reportMetric.score),
        delta: roundScore(reportMetric.score - goldenMetric.score),
      };

      if (classification === "pass") {
        passed += 1;
      } else if (classification === "warning") {
        warnings.push(entry);
      } else {
        regressions.push(entry);
      }
    }
  }

  const unbaselined = [];
  for (const [caseId, reportCase] of reportCases) {
    const goldenCase = goldenCases.get(caseId);
    for (const metric of reportCase.metrics) {
      if (metric.applicable !== true) {
        continue;
      }
      const hasBaseline = goldenCase !== undefined && goldenCase.metrics[metric.name] !== undefined;
      if (!hasBaseline) {
        unbaselined.push({ case: caseId, metric: metric.name, actual: roundScore(metric.score) });
      }
    }
  }

  const failedCount = regressions.length + missingCases.length + missingMetrics.length;
  const status = failedCount > 0 ? "failed" : warnings.length > 0 ? "warning" : "passed";

  return {
    status,
    summary: {
      compared: passed + warnings.length + regressions.length,
      passed,
      warnings: warnings.length,
      failed: regressions.length,
      missingCases: missingCases.length,
      missingMetrics: missingMetrics.length,
      unbaselined: unbaselined.length,
    },
    regressions,
    warnings,
    missingCases,
    missingMetrics,
    unbaselined,
  };
}

/**
 * Assert that an unknown value has the report shape the comparator needs.
 *
 * @param {unknown} report
 * @returns {asserts report is object}
 * @throws {GoldenError} When the report shape is malformed.
 */
function assertReportShape(report) {
  if (report === null || typeof report !== "object" || Array.isArray(report)) {
    throw new GoldenError("Benchmark report must be a JSON object.");
  }

  const reportObject = /** @type {Record<string, unknown>} */ (report);
  const results = reportObject.results;

  if (results === null || typeof results !== "object" || Array.isArray(results)) {
    throw new GoldenError("Benchmark report must contain a results object.");
  }

  const resultsObject = /** @type {Record<string, unknown>} */ (results);
  if (!Array.isArray(resultsObject.cases)) {
    throw new GoldenError("Benchmark report results.cases must be an array.");
  }

  for (const [caseIndex, caseEntry] of resultsObject.cases.entries()) {
    if (caseEntry === null || typeof caseEntry !== "object" || Array.isArray(caseEntry)) {
      throw new GoldenError(`Benchmark report results.cases[${caseIndex}] must be an object.`);
    }

    const caseObject = /** @type {Record<string, unknown>} */ (caseEntry);
    if (typeof caseObject.id !== "string") {
      throw new GoldenError(`Benchmark report results.cases[${caseIndex}].id must be a string.`);
    }
    if (typeof caseObject.status !== "string") {
      throw new GoldenError(
        `Benchmark report results.cases[${caseIndex}].status must be a string.`,
      );
    }
    if (!Array.isArray(caseObject.metrics)) {
      throw new GoldenError(
        `Benchmark report results.cases[${caseIndex}].metrics must be an array.`,
      );
    }

    for (const [metricIndex, metricEntry] of caseObject.metrics.entries()) {
      if (metricEntry === null || typeof metricEntry !== "object" || Array.isArray(metricEntry)) {
        throw new GoldenError(
          `Benchmark report results.cases[${caseIndex}].metrics[${metricIndex}] must be an object.`,
        );
      }

      const metricObject = /** @type {Record<string, unknown>} */ (metricEntry);
      if (typeof metricObject.name !== "string") {
        throw new GoldenError(
          `Benchmark report results.cases[${caseIndex}].metrics[${metricIndex}].name must be a string.`,
        );
      }
      if (typeof metricObject.score !== "number" || !Number.isFinite(metricObject.score)) {
        throw new GoldenError(
          `Benchmark report results.cases[${caseIndex}].metrics[${metricIndex}].score must be a finite number.`,
        );
      }
      if (typeof metricObject.applicable !== "boolean") {
        throw new GoldenError(
          `Benchmark report results.cases[${caseIndex}].metrics[${metricIndex}].applicable must be a boolean.`,
        );
      }
    }
  }
}
