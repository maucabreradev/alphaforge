/**
 * @module
 *
 * Performance regression check CLI.
 *
 * Loads the committed official reference baseline and a measured performance
 * report, compares them, writes the comparison result, prints a human
 * summary, and exits with code `1` when the comparison status is `failed`.
 *
 * WARNING and passed comparisons exit with code `0`: WARNING is advisory only
 * and requires review, but does not block anything. The performance check is
 * a local developer tool; it never runs in CI because wall-clock execution
 * time is environment-dependent (ADR-021).
 *
 * Usage:
 *
 *   node benchmarks/performance/check.mjs --baseline <baseline.json> --report <report.json>
 *   node benchmarks/performance/check.mjs --baseline <baseline.json> --report <report.json> --out <comparison.json>
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { comparePerformance } from "./compare.mjs";
import { PerformanceError, assertPerformanceBaseline } from "./types.mjs";

/**
 * @typedef {{ baseline: string; report: string; out: string | null }} CheckArguments
 */

/**
 * Parse check CLI arguments.
 *
 * @param {string[]} args
 * @returns {CheckArguments}
 * @throws {PerformanceError} When required arguments are missing or unknown
 *   flags are provided.
 */
export function parseCheckArguments(args) {
  let baseline = null;
  let report = null;
  let out = null;

  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--baseline") {
      baseline = args[index + 1];
      if (!baseline) {
        throw new PerformanceError("The --baseline flag requires a baseline path.");
      }
      index += 1;
    } else if (args[index] === "--report") {
      report = args[index + 1];
      if (!report) {
        throw new PerformanceError("The --report flag requires a report path.");
      }
      index += 1;
    } else if (args[index] === "--out") {
      out = args[index + 1];
      if (!out) {
        throw new PerformanceError("The --out flag requires a comparison path.");
      }
      index += 1;
    } else if (args[index] === "--help") {
      throw new PerformanceError(
        "Usage: node benchmarks/performance/check.mjs --baseline <baseline.json> --report <report.json> [--out <comparison.json>]",
      );
    } else {
      throw new PerformanceError(`Unknown argument "${args[index]}".`);
    }
  }

  if (baseline === null) {
    throw new PerformanceError("Missing required --baseline flag.");
  }
  if (report === null) {
    throw new PerformanceError("Missing required --report flag.");
  }

  return { baseline, report, out };
}

/**
 * Default comparison output path: sibling of the report with a
 * "-comparison.json" suffix.
 *
 * @param {string} reportPath
 * @returns {string}
 */
function defaultComparisonPath(reportPath) {
  const extension = ".json";
  const base = reportPath.endsWith(extension) ? reportPath.slice(0, -extension.length) : reportPath;
  return `${base}-comparison.json`;
}

/**
 * Read and parse a JSON file.
 *
 * @param {string} path
 * @param {string} label - Human label for error messages.
 * @returns {Promise<unknown>}
 * @throws {PerformanceError} When the file cannot be read or parsed.
 */
async function readJsonFile(path, label) {
  let raw;
  try {
    raw = await readFile(path, "utf-8");
  } catch (error) {
    throw new PerformanceError(`Cannot read ${label} "${path}": ${errorMessage(error)}`);
  }
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new PerformanceError(`${label} "${path}" is not valid JSON: ${errorMessage(error)}`);
  }
}

/**
 * Extract a safe, path-independent error message.
 *
 * @param {unknown} error
 * @returns {string}
 */
function errorMessage(error) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "unknown error";
}

/**
 * Serialize a comparison result deterministically.
 *
 * @param {object} result - The result of `comparePerformance`.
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
 * @param {object} result - The result of `comparePerformance`.
 * @returns {string}
 */
export function summarizeComparison(result) {
  const summary = result.summary;
  return (
    `Performance regression — ${result.status}. ` +
    `compared: ${summary.compared}, passed: ${summary.passed}, ` +
    `warnings: ${summary.warnings}, failed: ${summary.failed}, ` +
    `missing cases: ${summary.missingCases}, unbaselined: ${summary.unbaselined}.`
  );
}

/**
 * Human detail lines for a comparison result, one per regression, warning,
 * missing case, and unbaselined entry.
 *
 * @param {object} result - The result of `comparePerformance`.
 * @returns {string[]}
 */
export function renderComparisonDetails(result) {
  const lines = [];

  for (const entry of result.regressions) {
    lines.push(
      `FAIL ${entry.case} baseline=${entry.baseline}ms actual=${entry.actual}ms delta=${entry.delta}ms`,
    );
  }
  for (const entry of result.warnings) {
    lines.push(
      `WARN ${entry.case} baseline=${entry.baseline}ms actual=${entry.actual}ms delta=${entry.delta}ms`,
    );
  }
  for (const caseId of result.missingCases) {
    lines.push(`FAIL case "${caseId}" missing from the measured report.`);
  }
  for (const entry of result.unbaselined) {
    lines.push(`INFO case "${entry.case}" has no baseline (actual=${entry.actual}ms).`);
  }

  return lines;
}

async function main() {
  const {
    baseline: baselinePath,
    report: reportPath,
    out,
  } = parseCheckArguments(process.argv.slice(2));

  const baseline = await readJsonFile(baselinePath, "Performance baseline");
  assertPerformanceBaseline(baseline);
  const report = await readJsonFile(reportPath, "Performance report");

  const result = comparePerformance({ baseline, report });

  const comparisonPath = out ?? defaultComparisonPath(reportPath);
  await writeComparisonFile(result, comparisonPath);

  console.log(summarizeComparison(result));
  for (const line of renderComparisonDetails(result)) {
    console.log(line);
  }
  console.log(`Comparison written to ${comparisonPath}`);

  process.exit(result.status === "failed" ? 1 : 0);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
