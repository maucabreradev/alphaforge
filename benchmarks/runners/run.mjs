/**
 * @module
 *
 * Benchmark runner entry point.
 *
 * Executes a benchmark suite manifest through the AlphaForge public API and
 * produces a deterministic report:
 *
 *   load manifest → resolve paths → execute cases → run metrics → report
 *
 * The runner never imports from `src/`, `validation/`, or `scripts/`. All
 * public API access happens through `./alphaforge-adapter.mjs`. It can be
 * imported by the future CLI or executed directly:
 *
 *   node benchmarks/runners/run.mjs --suite benchmarks/datasets/synthetic.json
 *   node benchmarks/runners/run.mjs --suite <manifest> --out <report.json>
 */

import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
import { executeCase } from "./execute-case.mjs";
import {
  BenchmarkManifestError,
  loadBenchmarkManifest,
  resolveBenchmarkManifest,
  validateBenchmarkManifest,
} from "./manifest.mjs";
import { buildReport, writeReportFile } from "./report.mjs";

export {
  BenchmarkManifestError,
  loadBenchmarkManifest,
  resolveBenchmarkManifest,
  validateBenchmarkManifest,
} from "./manifest.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "..", "..");
const DEFAULT_REPORTS_DIR = join(REPO_ROOT, "benchmarks", "reports");

/**
 * Run a benchmark suite and build a deterministic report.
 *
 * The optional `onCaseResult` callback receives `(caseId, durationMs)` after
 * every enabled case finishes executing. It is a strictly optional timing
 * observation hook for measurement tooling: it never influences execution,
 * never modifies the report, and has no effect on the deterministic `results`
 * block. Disabled cases are not executed and are not reported through the
 * callback.
 *
 * @param {string} suitePath - Absolute path to the JSON manifest file.
 * @param {{ onCaseResult?: (caseId: string, durationMs: number) => void }} [options]
 *   - Optional observation hook (default: none).
 * @returns {Promise<object>} The benchmark report (see `report.mjs`).
 * @throws {BenchmarkManifestError} When the manifest is unreadable or invalid.
 */
export async function runBenchmarkSuite(suitePath, options = {}) {
  const manifest = await loadBenchmarkManifest(suitePath);
  const resolved = resolveBenchmarkManifest(manifest, suitePath);
  const manifestDir = dirname(suitePath);

  const caseResults = [];
  for (const case_ of resolved.cases) {
    const startedAt = performance.now();
    const result = await executeCase(case_, manifestDir);
    if (case_.enabled && options.onCaseResult !== undefined) {
      options.onCaseResult(result.id, performance.now() - startedAt);
    }
    caseResults.push(result);
  }

  return buildReport(resolved, caseResults);
}

/**
 * @typedef {{ suite: string; out: string | null }} CliArguments
 */

/**
 * Parse runner CLI arguments.
 *
 * @param {string[]} args
 * @returns {CliArguments}
 * @throws {BenchmarkManifestError} When required arguments are missing or an
 *   unknown flag is provided.
 */
export function parseRunnerArguments(args) {
  let suite = null;
  let out = null;

  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--suite") {
      suite = args[index + 1];
      if (!suite) {
        throw new BenchmarkManifestError("The --suite flag requires a manifest path.");
      }
      index += 1;
    } else if (args[index] === "--out") {
      out = args[index + 1];
      if (!out) {
        throw new BenchmarkManifestError("The --out flag requires a report path.");
      }
      index += 1;
    } else if (args[index] === "--help") {
      throw new BenchmarkManifestError(
        "Usage: node benchmarks/runners/run.mjs --suite <manifest> [--out <report.json>]",
      );
    } else {
      throw new BenchmarkManifestError(`Unknown argument "${args[index]}".`);
    }
  }

  if (suite === null) {
    throw new BenchmarkManifestError("Missing required --suite flag.");
  }

  return { suite, out };
}

/**
 * Summarize a report by case status.
 *
 * @param {object} report
 * @returns {string}
 */
export function summarizeReport(report) {
  const counts = {};
  for (const case_ of report.results.cases) {
    counts[case_.status] = (counts[case_.status] ?? 0) + 1;
  }
  const parts = Object.entries(counts)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([status, count]) => `${status}: ${count}`);
  return `Cases — ${parts.join(", ") || "none"}.`;
}

async function main() {
  const { suite, out } = parseRunnerArguments(process.argv.slice(2));

  const report = await runBenchmarkSuite(suite);
  const reportPath = out ?? join(DEFAULT_REPORTS_DIR, `${report.results.suite.id}.json`);
  await writeReportFile(report, reportPath);

  const failed = report.results.cases.some((case_) => case_.status === "failed");
  console.log(`Benchmark suite "${report.results.suite.id}" complete.`);
  console.log(summarizeReport(report));
  console.log(`Report written to ${reportPath}`);
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
