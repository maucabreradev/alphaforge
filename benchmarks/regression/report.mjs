/**
 * @module
 *
 * Golden regression comparison output.
 *
 * Serialization of comparison results is deterministic (stable key insertion
 * order, two space indentation, trailing newline), so repeated comparisons of
 * the same inputs produce byte-identical files. Human summaries and detail
 * lines are provided for CLI output.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

/**
 * Serialize a comparison result deterministically.
 *
 * @param {object} result - The result of `compareReportToGolden`.
 * @returns {string}
 */
export function serializeComparison(result) {
  return `${JSON.stringify(result, null, 2)}\n`;
}

/**
 * Write a comparison result to a file, creating parent directories as needed.
 *
 * @param {object} result
 * @param {string} path - Destination path.
 * @returns {Promise<string>} The written path.
 */
export async function writeComparisonFile(result, path) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, serializeComparison(result), "utf-8");
  return path;
}

/**
 * One-line human summary of a comparison result.
 *
 * @param {object} result - The result of `compareReportToGolden`.
 * @returns {string}
 */
export function summarizeComparison(result) {
  const summary = result.summary;
  return (
    `Golden regression — ${result.status}. ` +
    `compared: ${summary.compared}, passed: ${summary.passed}, ` +
    `warnings: ${summary.warnings}, failed: ${summary.failed}, ` +
    `missing cases: ${summary.missingCases}, missing metrics: ${summary.missingMetrics}, ` +
    `unbaselined: ${summary.unbaselined}.`
  );
}

/**
 * Human detail lines for a comparison result, one per regression, warning,
 * missing case, missing metric, and unbaselined entry.
 *
 * @param {object} result - The result of `compareReportToGolden`.
 * @returns {string[]}
 */
export function renderComparisonDetails(result) {
  const lines = [];

  for (const entry of result.regressions) {
    lines.push(
      `FAIL ${entry.case} ${entry.metric} baseline=${entry.baseline} actual=${entry.actual} delta=${entry.delta}`,
    );
  }
  for (const entry of result.warnings) {
    lines.push(
      `WARN ${entry.case} ${entry.metric} baseline=${entry.baseline} actual=${entry.actual} delta=${entry.delta}`,
    );
  }
  for (const caseId of result.missingCases) {
    lines.push(`FAIL case "${caseId}" missing from the report.`);
  }
  for (const entry of result.missingMetrics) {
    lines.push(
      `FAIL metric "${entry.metric}" missing for case "${entry.case}" (baseline=${entry.baseline}).`,
    );
  }
  for (const entry of result.unbaselined) {
    lines.push(
      `INFO case "${entry.case}" metric "${entry.metric}" has no baseline (actual=${entry.actual}).`,
    );
  }

  return lines;
}
