/**
 * @module
 *
 * Golden baseline extraction.
 *
 * Derives a golden baseline from the deterministic `results` block of a
 * benchmark report produced by the Phase 3.2 runner. Golden baselines are
 * never hand-written: the extractor is the only way to create them, so a
 * baseline always represents the measured quality of the current
 * implementation (ADR-021).
 *
 * Extraction rules:
 *
 * - Only `passed` cases enter the baseline.
 * - Only metrics with `applicable: true` enter the baseline; non-applicable
 *   metrics have score 0 and no baseline meaning.
 * - Scores are rounded to 4 decimal places (`roundScore`).
 * - Each metric receives its default tolerance from `thresholds.mjs`.
 * - The golden `suite` is the suite id from the report.
 *
 * The extractor imports no runner modules, no fixture generators, and no
 * public API. It can run as a module or as a CLI:
 *
 *   node benchmarks/regression/extract.mjs --report <report.json> --out <golden.json>
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { GOLDEN_SCHEMA_VERSION, GoldenError, roundScore } from "./types.mjs";
import { getDefaultTolerance } from "./thresholds.mjs";

/**
 * Extract a golden baseline from a benchmark report.
 *
 * @param {unknown} report - The report object returned by `runBenchmarkSuite`.
 * @returns {object} The golden baseline object.
 * @throws {GoldenError} When the report cannot be mapped to a golden baseline.
 */
export function extractGoldenBaseline(report) {
  if (report === null || typeof report !== "object" || Array.isArray(report)) {
    throw new GoldenError("Benchmark report must be a JSON object.");
  }

  const reportObject = /** @type {Record<string, unknown>} */ (report);
  const results = reportObject.results;

  if (results === null || typeof results !== "object" || Array.isArray(results)) {
    throw new GoldenError("Benchmark report must contain a results object.");
  }

  const resultsObject = /** @type {Record<string, unknown>} */ (results);
  const suite = resultsObject.suite;

  if (suite === null || typeof suite !== "object" || Array.isArray(suite)) {
    throw new GoldenError("Benchmark report results must contain a suite object.");
  }

  const suiteObject = /** @type {Record<string, unknown>} */ (suite);
  if (typeof suiteObject.id !== "string") {
    throw new GoldenError("Benchmark report results.suite.id must be a string.");
  }

  if (!Array.isArray(resultsObject.cases)) {
    throw new GoldenError("Benchmark report results.cases must be an array.");
  }

  const cases = [];
  for (const [index, caseEntry] of resultsObject.cases.entries()) {
    const goldenCase = extractGoldenCase(caseEntry, `results.cases[${index}]`);
    if (goldenCase !== null) {
      cases.push(goldenCase);
    }
  }

  return {
    version: GOLDEN_SCHEMA_VERSION,
    suite: suiteObject.id,
    cases,
  };
}

/**
 * Extract a golden case from a report case, or `null` when the case carries no
 * baseline data (non-passed status or no applicable metrics).
 *
 * @param {unknown} caseEntry
 * @param {string} path - Location for error messages.
 * @returns {{ id: string; metrics: Record<string, { score: number; tolerance: number }> } | null}
 * @throws {GoldenError} When the case entry is malformed.
 */
function extractGoldenCase(caseEntry, path) {
  if (caseEntry === null || typeof caseEntry !== "object" || Array.isArray(caseEntry)) {
    throw new GoldenError(`Benchmark ${path} must be an object.`);
  }

  const caseObject = /** @type {Record<string, unknown>} */ (caseEntry);

  if (typeof caseObject.id !== "string") {
    throw new GoldenError(`Benchmark ${path}.id must be a string.`);
  }

  if (caseObject.status !== "passed") {
    return null;
  }

  if (!Array.isArray(caseObject.metrics)) {
    throw new GoldenError(`Benchmark ${path}.metrics must be an array.`);
  }

  const metrics = {};
  for (const [metricIndex, metricEntry] of caseObject.metrics.entries()) {
    const goldenMetric = extractGoldenMetric(metricEntry, `${path}.metrics[${metricIndex}]`);
    if (goldenMetric !== null) {
      metrics[goldenMetric.name] = {
        score: goldenMetric.score,
        tolerance: goldenMetric.tolerance,
      };
    }
  }

  if (Object.keys(metrics).length === 0) {
    return null;
  }

  return { id: caseObject.id, metrics };
}

/**
 * Extract a golden metric from a report metric, or `null` when the metric is
 * not applicable.
 *
 * @param {unknown} metricEntry
 * @param {string} path - Location for error messages.
 * @returns {{ name: string; score: number; tolerance: number } | null}
 * @throws {GoldenError} When the metric entry is malformed.
 */
function extractGoldenMetric(metricEntry, path) {
  if (metricEntry === null || typeof metricEntry !== "object" || Array.isArray(metricEntry)) {
    throw new GoldenError(`Benchmark ${path} must be an object.`);
  }

  const metricObject = /** @type {Record<string, unknown>} */ (metricEntry);

  if (typeof metricObject.name !== "string") {
    throw new GoldenError(`Benchmark ${path}.name must be a string.`);
  }

  if (metricObject.applicable !== true) {
    return null;
  }

  if (
    typeof metricObject.score !== "number" ||
    !Number.isFinite(metricObject.score) ||
    metricObject.score < 0 ||
    metricObject.score > 1
  ) {
    throw new GoldenError(`Benchmark ${path}.score must be a finite number in [0, 1].`);
  }

  return {
    name: metricObject.name,
    score: roundScore(metricObject.score),
    tolerance: getDefaultTolerance(metricObject.name),
  };
}

/**
 * Serialize a golden baseline deterministically.
 *
 * @param {object} golden
 * @returns {string}
 */
export function serializeGoldenBaseline(golden) {
  return `${JSON.stringify(golden, null, 2)}\n`;
}

/**
 * Write a golden baseline to a file, creating parent directories as needed.
 *
 * @param {object} golden
 * @param {string} path - Destination path.
 * @returns {Promise<string>} The written path.
 */
export async function writeGoldenBaselineFile(golden, path) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, serializeGoldenBaseline(golden), "utf-8");
  return path;
}

/**
 * @typedef {{ report: string; out: string }} ExtractArguments
 */

/**
 * Parse extractor CLI arguments.
 *
 * @param {string[]} args
 * @returns {ExtractArguments}
 * @throws {GoldenError} When required arguments are missing or unknown flags
 *   are provided.
 */
export function parseExtractArguments(args) {
  let report = null;
  let out = null;

  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--report") {
      report = args[index + 1];
      if (!report) {
        throw new GoldenError("The --report flag requires a report path.");
      }
      index += 1;
    } else if (args[index] === "--out") {
      out = args[index + 1];
      if (!out) {
        throw new GoldenError("The --out flag requires a golden path.");
      }
      index += 1;
    } else if (args[index] === "--help") {
      throw new GoldenError(
        "Usage: node benchmarks/regression/extract.mjs --report <report.json> --out <golden.json>",
      );
    } else {
      throw new GoldenError(`Unknown argument "${args[index]}".`);
    }
  }

  if (report === null) {
    throw new GoldenError("Missing required --report flag.");
  }
  if (out === null) {
    throw new GoldenError("Missing required --out flag.");
  }

  return { report, out };
}

async function main() {
  const { report: reportPath, out: outPath } = parseExtractArguments(process.argv.slice(2));

  let rawReport;
  try {
    rawReport = await readFile(reportPath, "utf-8");
  } catch (error) {
    throw new GoldenError(`Cannot read report "${reportPath}": ${errorMessage(error)}`);
  }

  let report;
  try {
    report = JSON.parse(rawReport);
  } catch (error) {
    throw new GoldenError(`Report "${reportPath}" is not valid JSON: ${errorMessage(error)}`);
  }

  const golden = extractGoldenBaseline(report);
  const goldenPath = await writeGoldenBaselineFile(golden, outPath);
  console.log(`Golden baseline extracted with ${golden.cases.length} cases.`);
  console.log(`Written to ${goldenPath}`);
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
