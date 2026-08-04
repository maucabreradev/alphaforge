/**
 * @module
 *
 * Per-case benchmark execution.
 *
 * Executes a single resolved benchmark case through the AlphaForge public API:
 *
 *   1. Disabled cases are reported without execution.
 *   2. Observations are checked and the frozen `reconstructPipeline` runs.
 *   3. When ground truth exists it is decoded through the public API adapter.
 *   4. Registered metrics run over the reconstructed output and ground truth.
 *
 * The runner never recreates AlphaForge algorithms and never imports from
 * `src/`. Failures are captured as structured case errors so one broken case
 * cannot silently kill the suite; the runner reports the error and continues.
 *
 * Error messages and paths in the report never contain absolute paths: file
 * paths are reported relative to the manifest directory.
 */

import { access } from "node:fs/promises";
import { relative } from "node:path";
import { runReconstructionPipeline } from "./alphaforge-adapter.mjs";
import { decodeExpectedAlpha, decodeExpectedForeground } from "./ground-truth.mjs";
import { BENCHMARK_METRICS } from "./metrics-registry.mjs";

/**
 * Deterministic case statuses.
 */
export const CASE_STATUS = {
  DISABLED: "disabled",
  PASSED: "passed",
  QUALITATIVE: "qualitative",
  FAILED: "failed",
};

/**
 * Structured case error codes.
 */
export const CASE_ERROR_CODES = {
  OBSERVATION_NOT_FOUND: "observation-not-found",
  EXPECTED_NOT_FOUND: "expected-not-found",
  INVALID_PIPELINE_CONFIG: "invalid-pipeline-config",
  PIPELINE_ERROR: "pipeline-error",
  METRIC_ERROR: "metric-error",
};

const ALLOWED_PIPELINE_KEYS = new Set(["cleanup", "trim"]);

/**
 * Execute one resolved benchmark case.
 *
 * @param {import("./manifest.mjs").ResolvedBenchmarkSuite["cases"][number]} case_
 *   - The resolved case with absolute observation and expected paths.
 * @param {string} manifestDir - Absolute manifest directory, used to render
 *   report paths relative to it.
 * @returns {Promise<{
 *   id: string;
 *   category: string;
 *   difficulty: string;
 *   status: string;
 *   metrics: Array<import("../metrics/types.mjs").BenchmarkMetricResult>;
 *   errors?: Array<{ code: string; message: string; path?: string }>;
 * }>}
 */
export async function executeCase(case_, manifestDir) {
  const base = {
    id: case_.id,
    category: case_.category,
    difficulty: case_.difficulty,
  };

  if (!case_.enabled) {
    return { ...base, status: CASE_STATUS.DISABLED, metrics: [] };
  }

  let pipelineOptions;
  try {
    pipelineOptions = buildPipelineOptions(case_);
  } catch (error) {
    return failedCase(base, CASE_ERROR_CODES.INVALID_PIPELINE_CONFIG, error, null, manifestDir);
  }

  const observationA = case_.resolvedInputs.observationA;
  const observationB = case_.resolvedInputs.observationB;
  const observationMissing = await missingPaths([observationA, observationB]);
  if (observationMissing.length > 0) {
    const missing = observationMissing[0];
    return failedCase(
      base,
      CASE_ERROR_CODES.OBSERVATION_NOT_FOUND,
      new Error(`Observation image not found: ${toManifestRelative(missing, manifestDir)}.`),
      toManifestRelative(missing, manifestDir),
      manifestDir,
    );
  }

  let reconstruction;
  try {
    reconstruction = await runReconstructionPipeline(pipelineOptions);
  } catch (error) {
    return failedCase(base, CASE_ERROR_CODES.PIPELINE_ERROR, error, null, manifestDir);
  }

  if (case_.resolvedExpected === null) {
    return { ...base, status: CASE_STATUS.QUALITATIVE, metrics: [] };
  }

  const expected = await loadExpectedGroundTruth(case_, manifestDir);
  if ("errors" in expected) {
    return failedCase(
      base,
      expected.errors[0].code,
      new Error(expected.errors[0].message),
      expected.errors[0].path,
      manifestDir,
    );
  }

  const context = {
    actualAlpha: reconstruction.alpha,
    actualForeground: reconstruction.foreground,
    expectedAlpha: expected.alpha,
    expectedForeground: expected.foreground,
    backgroundA: case_.resolvedInputs.backgroundA,
    backgroundB: case_.resolvedInputs.backgroundB,
  };

  const metrics = [];
  for (const metric of BENCHMARK_METRICS) {
    try {
      metrics.push(metric.run(context));
    } catch (error) {
      return failedCase(
        base,
        CASE_ERROR_CODES.METRIC_ERROR,
        new Error(`Metric "${metric.name}" failed for case "${case_.id}": ${errorMessage(error)}`),
        null,
        manifestDir,
      );
    }
  }

  return { ...base, status: CASE_STATUS.PASSED, metrics };
}

/**
 * Build `reconstructPipeline` options from a resolved case.
 *
 * The manifest `pipeline` field optionally maps to the public `cleanup` and
 * `trim` options. Unknown keys are defects, never silently ignored.
 *
 * @param {import("./manifest.mjs").ResolvedBenchmarkSuite["cases"][number]} case_
 * @returns {Record<string, unknown>}
 */
function buildPipelineOptions(case_) {
  const options = {
    observationAPath: case_.resolvedInputs.observationA,
    observationBPath: case_.resolvedInputs.observationB,
    backgroundA: case_.resolvedInputs.backgroundA,
    backgroundB: case_.resolvedInputs.backgroundB,
  };

  if (case_.pipeline === undefined) {
    return options;
  }

  const unknownKeys = Object.keys(case_.pipeline).filter((key) => !ALLOWED_PIPELINE_KEYS.has(key));
  if (unknownKeys.length > 0) {
    throw new Error(
      `Unknown pipeline option(s) "${unknownKeys.join('", "')}" for case "${case_.id}". ` +
        "Allowed options are: cleanup, trim.",
    );
  }

  if (case_.pipeline.cleanup !== undefined) {
    options.cleanup = case_.pipeline.cleanup;
  }
  if (case_.pipeline.trim !== undefined) {
    options.trim = case_.pipeline.trim;
  }
  return options;
}

/**
 * Decode the ground-truth assets for a case, or report which one is missing.
 *
 * @param {import("./manifest.mjs").ResolvedBenchmarkSuite["cases"][number]} case_
 * @param {string} manifestDir
 * @returns {Promise<
 *   | { alpha: object; foreground: object }
 *   | { errors: Array<{ code: string; message: string; path: string }> }
 * >}
 */
async function loadExpectedGroundTruth(case_, manifestDir) {
  const resolvedExpected = case_.resolvedExpected;
  if (resolvedExpected === null) {
    return {
      errors: [
        {
          code: CASE_ERROR_CODES.EXPECTED_NOT_FOUND,
          message: `Case "${case_.id}" declares ground truth but no resolved expected paths exist.`,
          path: "",
        },
      ],
    };
  }

  const expectedPaths = [];
  if (resolvedExpected.alpha !== null) {
    expectedPaths.push(["alpha", resolvedExpected.alpha]);
  }
  if (resolvedExpected.foreground !== null) {
    expectedPaths.push(["foreground", resolvedExpected.foreground]);
  }

  const missing = await missingPaths(expectedPaths.map(([, path]) => path));
  if (missing.length > 0) {
    const name = expectedPaths.find(([, path]) => path === missing[0])?.[0];
    const relativePath = toManifestRelative(missing[0], manifestDir);
    return {
      errors: [
        {
          code: CASE_ERROR_CODES.EXPECTED_NOT_FOUND,
          message: `Expected ${name} not found: ${relativePath}.`,
          path: relativePath,
        },
      ],
    };
  }

  const alpha =
    resolvedExpected.alpha !== null ? await decodeExpectedAlpha(resolvedExpected.alpha) : null;
  const foreground =
    resolvedExpected.foreground !== null
      ? await decodeExpectedForeground(resolvedExpected.foreground)
      : null;
  return { alpha, foreground };
}

/**
 * Return the paths in `paths` that do not exist.
 *
 * @param {string[]} paths
 * @returns {Promise<string[]>}
 */
async function missingPaths(paths) {
  const missing = [];
  for (const path of paths) {
    try {
      await access(path);
    } catch {
      missing.push(path);
    }
  }
  return missing;
}

/**
 * Render an absolute path relative to the manifest directory.
 *
 * @param {string} absolutePath
 * @param {string} manifestDir
 * @returns {string}
 */
function toManifestRelative(absolutePath, manifestDir) {
  return relative(manifestDir, absolutePath).split("\\").join("/");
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
 * Build a failed case result.
 *
 * The absolute manifest directory is stripped from the message so no absolute
 * path ever reaches a report.
 *
 * @param {{ id: string; category: string; difficulty: string }} base
 * @param {string} code
 * @param {unknown} error
 * @param {string | null} path
 * @param {string} manifestDir
 * @returns {object}
 */
function failedCase(base, code, error, path, manifestDir) {
  return {
    ...base,
    status: CASE_STATUS.FAILED,
    metrics: [],
    errors: [
      {
        code,
        message: errorMessage(error).split(manifestDir).join("…"),
        ...(path === null ? {} : { path }),
      },
    ],
  };
}
