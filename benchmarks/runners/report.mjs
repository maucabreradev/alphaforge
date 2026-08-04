/**
 * @module
 *
 * Deterministic benchmark report generation.
 *
 * The report is split into two blocks:
 *
 * - `results` — the deterministic benchmark outcome (suite metadata, per-case
 *   statuses and metric scores). This is the section the future golden
 *   regression layer compares. It contains no environment-dependent data and
 *   no absolute paths.
 * - `execution` — execution metadata (library version, Node version,
 *   platform, architecture). Informational only; it never affects golden
 *   comparison.
 *
 * Reports are serialized deterministically (stable key insertion order, two
 * space indentation, trailing newline). No timestamps or wall-clock data are
 * ever included, so repeated runs of the same suite on the same environment
 * produce byte-identical reports.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { alphaforgeVersion } from "./alphaforge-adapter.mjs";

/**
 * Version of the report schema. Bump when the report structure changes in a
 * way that invalidates previously stored golden baselines.
 */
export const REPORT_SCHEMA_VERSION = "1.0.0";

/**
 * Build a benchmark report from a resolved suite and its case results.
 *
 * @param {import("./manifest.mjs").BenchmarkSuite} suite - The validated
 *   suite (metadata only is used).
 * @param {Array<object>} caseResults - Results from `executeCase`.
 * @returns {object} The report object.
 */
export function buildReport(suite, caseResults) {
  return {
    benchmarkVersion: REPORT_SCHEMA_VERSION,
    results: {
      suite: {
        id: suite.id,
        name: suite.name,
        version: suite.version,
        ...(suite.description === undefined ? {} : { description: suite.description }),
      },
      cases: caseResults,
    },
    execution: {
      alphaforgeVersion,
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
    },
  };
}

/**
 * Serialize a report deterministically.
 *
 * @param {object} report
 * @returns {string}
 */
export function serializeReport(report) {
  return `${JSON.stringify(report, null, 2)}\n`;
}

/**
 * Write a report to a file, creating parent directories as needed.
 *
 * @param {object} report
 * @param {string} path - Destination path.
 * @returns {Promise<string>} The written path.
 */
export async function writeReportFile(report, path) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, serializeReport(report), "utf-8");
  return path;
}
