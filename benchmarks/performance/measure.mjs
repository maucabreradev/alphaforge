/**
 * @module
 *
 * Benchmark performance measurement.
 *
 * Measures the wall-clock execution time of the benchmark runner for a suite
 * and writes a measured performance report:
 *
 *   load manifest → run suite (with per-case timing) → performance report
 *
 * The measurement is purely observational (ADR-021): it consumes the runner
 * through its optional timing callback and never modifies benchmark
 * execution, the deterministic benchmark report, or golden regression
 * results. The runner's report remains byte-identical with or without
 * measurement.
 *
 * Only enabled cases are timed; disabled cases are not executed and do not
 * appear in the measured report. Durations are rounded to whole
 * milliseconds. The measured report is written to
 * `benchmarks/reports/performance.json` by default (gitignored).
 *
 * Usage:
 *
 *   node benchmarks/performance/measure.mjs --suite benchmarks/datasets/synthetic.json
 *   node benchmarks/performance/measure.mjs --suite <manifest> --out <report.json>
 */

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { runBenchmarkSuite } from "../runners/run.mjs";
import { PERFORMANCE_SCHEMA_VERSION, PerformanceError, roundDuration } from "./types.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "..", "..");
const DEFAULT_REPORTS_DIR = join(REPO_ROOT, "benchmarks", "reports");
const DEFAULT_REPORT_PATH = join(DEFAULT_REPORTS_DIR, "performance.json");

/**
 * Measure the execution time of a benchmark suite.
 *
 * @param {string} suitePath - Absolute path to the JSON manifest file.
 * @returns {Promise<object>} The measured performance report (see
 *   `types.mjs` for the schema).
 * @throws {BenchmarkManifestError} When the manifest is unreadable or
 *   invalid.
 */
export async function measureBenchmarkSuite(suitePath) {
  const timings = [];
  const startedAt = performance.now();
  const report = await runBenchmarkSuite(suitePath, {
    onCaseResult: (caseId, durationMs) => {
      timings.push({ id: caseId, durationMs: roundDuration(durationMs) });
    },
  });
  const totalDurationMs = roundDuration(performance.now() - startedAt);

  const statusByCase = new Map(report.results.cases.map((case_) => [case_.id, case_.status]));
  const cases = timings.map(({ id, durationMs }) => ({
    id,
    status: statusByCase.get(id) ?? "unknown",
    durationMs,
  }));

  return {
    performanceVersion: PERFORMANCE_SCHEMA_VERSION,
    suite: report.results.suite.id,
    cases,
    totalDurationMs,
    environment: {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
    },
  };
}

/**
 * @typedef {{ suite: string; out: string | null }} MeasureArguments
 */

/**
 * Parse measure CLI arguments.
 *
 * @param {string[]} args
 * @returns {MeasureArguments}
 * @throws {PerformanceError} When required arguments are missing or an
 *   unknown flag is provided.
 */
export function parseMeasureArguments(args) {
  let suite = null;
  let out = null;

  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--suite") {
      suite = args[index + 1];
      if (!suite) {
        throw new PerformanceError("The --suite flag requires a manifest path.");
      }
      index += 1;
    } else if (args[index] === "--out") {
      out = args[index + 1];
      if (!out) {
        throw new PerformanceError("The --out flag requires a report path.");
      }
      index += 1;
    } else if (args[index] === "--help") {
      throw new PerformanceError(
        "Usage: node benchmarks/performance/measure.mjs --suite <manifest> [--out <report.json>]",
      );
    } else {
      throw new PerformanceError(`Unknown argument "${args[index]}".`);
    }
  }

  if (suite === null) {
    throw new PerformanceError("Missing required --suite flag.");
  }

  return { suite, out };
}

/**
 * Serialize a measured performance report deterministically.
 *
 * Durations vary between runs by nature, but the structure is stable (stable
 * key order, two-space indentation, trailing newline).
 *
 * @param {object} report
 * @returns {string}
 */
export function serializePerformanceReport(report) {
  return `${JSON.stringify(report, null, 2)}\n`;
}

/**
 * Write a measured performance report to a file, creating parent directories
 * as needed.
 *
 * @param {object} report
 * @param {string} path - Destination path.
 * @returns {Promise<string>} The written path.
 */
export async function writePerformanceReport(report, path) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, serializePerformanceReport(report), "utf-8");
  return path;
}

async function main() {
  const { suite, out } = parseMeasureArguments(process.argv.slice(2));

  const report = await measureBenchmarkSuite(suite);
  const reportPath = out ?? DEFAULT_REPORT_PATH;
  await writePerformanceReport(report, reportPath);

  console.log(`Performance measurement for suite "${report.suite}" complete.`);
  console.log(`Cases: ${report.cases.length}, total: ${report.totalDurationMs} ms.`);
  console.log(`Report written to ${reportPath}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
