/**
 * @module
 *
 * Golden regression check CLI.
 *
 * Loads a golden baseline and a benchmark report, compares them, writes the
 * comparison result, prints a human summary, and exits with code `1` when the
 * comparison status is `failed`.
 *
 * WARNING and passed comparisons exit with code `0`: WARNING is advisory only
 * and requires review, but does not block CI (ADR-021).
 *
 * Usage:
 *
 *   node benchmarks/regression/check.mjs --golden <golden.json> --report <report.json>
 *   node benchmarks/regression/check.mjs --golden <golden.json> --report <report.json> --out <comparison.json>
 */

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { compareReportToGolden } from "./comparator.mjs";
import { renderComparisonDetails, summarizeComparison, writeComparisonFile } from "./report.mjs";
import { GoldenError, assertGoldenBaseline } from "./types.mjs";

/**
 * @typedef {{ golden: string; report: string; out: string | null }} CheckArguments
 */

/**
 * Parse check CLI arguments.
 *
 * @param {string[]} args
 * @returns {CheckArguments}
 * @throws {GoldenError} When required arguments are missing or unknown flags
 *   are provided.
 */
export function parseCheckArguments(args) {
  let golden = null;
  let report = null;
  let out = null;

  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--golden") {
      golden = args[index + 1];
      if (!golden) {
        throw new GoldenError("The --golden flag requires a golden path.");
      }
      index += 1;
    } else if (args[index] === "--report") {
      report = args[index + 1];
      if (!report) {
        throw new GoldenError("The --report flag requires a report path.");
      }
      index += 1;
    } else if (args[index] === "--out") {
      out = args[index + 1];
      if (!out) {
        throw new GoldenError("The --out flag requires a comparison path.");
      }
      index += 1;
    } else if (args[index] === "--help") {
      throw new GoldenError(
        "Usage: node benchmarks/regression/check.mjs --golden <golden.json> --report <report.json> [--out <comparison.json>]",
      );
    } else {
      throw new GoldenError(`Unknown argument "${args[index]}".`);
    }
  }

  if (golden === null) {
    throw new GoldenError("Missing required --golden flag.");
  }
  if (report === null) {
    throw new GoldenError("Missing required --report flag.");
  }

  return { golden, report, out };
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
 * @throws {GoldenError} When the file cannot be read or parsed.
 */
async function readJsonFile(path, label) {
  let raw;
  try {
    raw = await readFile(path, "utf-8");
  } catch (error) {
    throw new GoldenError(`Cannot read ${label} "${path}": ${errorMessage(error)}`);
  }
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new GoldenError(`${label} "${path}" is not valid JSON: ${errorMessage(error)}`);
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

async function main() {
  const {
    golden: goldenPath,
    report: reportPath,
    out,
  } = parseCheckArguments(process.argv.slice(2));

  const golden = await readJsonFile(goldenPath, "Golden baseline");
  assertGoldenBaseline(golden);
  const report = await readJsonFile(reportPath, "Benchmark report");

  const result = compareReportToGolden({ golden, report });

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
