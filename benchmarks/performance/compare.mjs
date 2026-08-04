/**
 * @module
 *
 * Performance regression comparison engine.
 *
 * Compares the measured durations of a performance report against the
 * committed official reference baseline (ADR-021). The comparator is
 * deterministic and pure: it reads plain JSON-shaped inputs and returns a
 * plain result object. It imports only Node built-ins and sibling
 * performance modules, and it never influences the benchmark runner, the
 * deterministic benchmark report, or golden regression.
 *
 * Classification of a baseline case, where `reference` is the stored
 * duration, `warningFactor` and `failFactor` come from `thresholds.mjs`:
 *
 * - PASS     — `actual <= reference * warningFactor`
 * - WARNING  — `reference * warningFactor < actual <= reference * failFactor`
 * - FAIL     — `actual > reference * failFactor`
 *
 * Boundary values are inclusive on the acceptance side: a measured duration
 * exactly at `reference * warningFactor` is PASS, and exactly at
 * `reference * failFactor` is WARNING.
 *
 * A baseline case absent from the measured report is a FAIL: a case that
 * disappeared from execution is a regression. Measured cases without a
 * baseline entry are `unbaselined` and informational only; they never affect
 * the status.
 */

import { FAIL_SLOWDOWN_FACTOR, WARNING_SLOWDOWN_FACTOR } from "./thresholds.mjs";
import {
  PerformanceError,
  assertPerformanceBaseline,
  assertPerformanceReport,
  roundDuration,
} from "./types.mjs";

/**
 * Compare a measured performance report against the official reference
 * baseline.
 *
 * @param {{ baseline: unknown; report: unknown }} inputs
 * @returns {{
 *   status: "passed" | "warning" | "failed";
 *   summary: {
 *     compared: number;
 *     passed: number;
 *     warnings: number;
 *     failed: number;
 *     missingCases: number;
 *     unbaselined: number;
 *   };
 *   regressions: Array<{ case: string; baseline: number; actual: number; delta: number }>;
 *   warnings: Array<{ case: string; baseline: number; actual: number; delta: number }>;
 *   missingCases: string[];
 *   unbaselined: Array<{ case: string; actual: number }>;
 * }}
 * @throws {PerformanceError} When the baseline or the measured report shape
 *   is malformed.
 */
export function comparePerformance({ baseline, report }) {
  assertPerformanceBaseline(baseline);
  assertPerformanceReport(report);

  const baselineCases = new Map(baseline.cases.map((case_) => [case_.id, case_.durationMs]));
  const reportCases = new Map(report.cases.map((case_) => [case_.id, case_.durationMs]));

  const regressions = [];
  const warnings = [];
  const missingCases = [];
  let passed = 0;

  for (const baselineCase of baseline.cases) {
    const actual = reportCases.get(baselineCase.id);
    if (actual === undefined) {
      missingCases.push(baselineCase.id);
      continue;
    }

    const classification = classifyDuration(baselineCase.durationMs, actual);
    const entry = {
      case: baselineCase.id,
      baseline: roundDuration(baselineCase.durationMs),
      actual: roundDuration(actual),
      delta: roundDuration(actual - baselineCase.durationMs),
    };

    if (classification === "pass") {
      passed += 1;
    } else if (classification === "warning") {
      warnings.push(entry);
    } else {
      regressions.push(entry);
    }
  }

  const unbaselined = [];
  for (const [caseId, actual] of reportCases) {
    if (!baselineCases.has(caseId)) {
      unbaselined.push({ case: caseId, actual: roundDuration(actual) });
    }
  }

  const failedCount = regressions.length + missingCases.length;
  const status = failedCount > 0 ? "failed" : warnings.length > 0 ? "warning" : "passed";

  return {
    status,
    summary: {
      compared: passed + warnings.length + regressions.length,
      passed,
      warnings: warnings.length,
      failed: regressions.length,
      missingCases: missingCases.length,
      unbaselined: unbaselined.length,
    },
    regressions,
    warnings,
    missingCases,
    unbaselined,
  };
}

/**
 * Classify a single duration comparison.
 *
 * @param {number} reference - Stored baseline duration in milliseconds.
 * @param {number} actual - Measured duration in milliseconds.
 * @returns {"pass" | "warning" | "fail"}
 * @throws {TypeError} When inputs are not finite non-negative numbers.
 */
export function classifyDuration(reference, actual) {
  if (!Number.isFinite(reference) || !Number.isFinite(actual) || reference < 0 || actual < 0) {
    throw new TypeError(
      "classifyDuration requires finite non-negative reference and actual durations.",
    );
  }

  if (actual <= reference * WARNING_SLOWDOWN_FACTOR) {
    return "pass";
  }
  if (actual <= reference * FAIL_SLOWDOWN_FACTOR) {
    return "warning";
  }
  return "fail";
}
