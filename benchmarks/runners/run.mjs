import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

/**
 * Error thrown when a benchmark manifest is invalid or cannot be loaded.
 */
export class BenchmarkManifestError extends Error {
  /**
   * @param {string} message
   * @param {Record<string, unknown>} [context]
   */
  constructor(message, context = {}) {
    super(message);
    this.name = "BenchmarkManifestError";
    this.context = context;
  }
}

const VALID_DIFFICULTIES = new Set(["easy", "medium", "hard"]);

/**
 * Load a benchmark manifest from the filesystem and validate its structure.
 *
 * @param {string} suitePath - Absolute path to the JSON manifest file.
 * @returns {Promise<BenchmarkSuite>} The validated manifest.
 * @throws {BenchmarkManifestError} When the file is unreadable or invalid.
 */
export async function loadBenchmarkManifest(suitePath) {
  let content;
  try {
    content = await readFile(suitePath, "utf-8");
  } catch (error) {
    throw new BenchmarkManifestError(`Unable to read benchmark manifest "${suitePath}".`, {
      cause: error,
    });
  }

  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch (error) {
    throw new BenchmarkManifestError(`Invalid JSON in benchmark manifest "${suitePath}".`, {
      cause: error,
    });
  }

  validateBenchmarkManifest(parsed);
  return parsed;
}

/**
 * Resolve relative paths in a benchmark manifest against the manifest directory.
 *
 * Returns a new object; the input manifest is not mutated.
 *
 * @param {BenchmarkSuite} manifest - The validated manifest.
 * @param {string} suitePath - Absolute path to the manifest file.
 * @returns {ResolvedBenchmarkSuite} The manifest with resolved absolute paths.
 */
export function resolveBenchmarkManifest(manifest, suitePath) {
  validateBenchmarkManifest(manifest);
  const baseDir = dirname(suitePath);

  const resolvedCases = manifest.cases.map((case_) => {
    const resolvedInputs = {
      observationA: resolve(baseDir, case_.inputs.observationA),
      observationB: resolve(baseDir, case_.inputs.observationB),
      backgroundA: case_.inputs.backgroundA,
      backgroundB: case_.inputs.backgroundB,
    };

    const resolvedExpected = case_.expected
      ? {
          alpha: case_.expected.alpha ? resolve(baseDir, case_.expected.alpha) : null,
          foreground: case_.expected.foreground
            ? resolve(baseDir, case_.expected.foreground)
            : null,
        }
      : null;

    return {
      ...case_,
      resolvedInputs,
      resolvedExpected,
    };
  });

  return {
    ...manifest,
    cases: resolvedCases,
  };
}

/**
 * Validate a benchmark manifest structure.
 *
 * @param {unknown} manifest
 * @throws {BenchmarkManifestError}
 */
export function validateBenchmarkManifest(manifest) {
  if (manifest === null || typeof manifest !== "object") {
    throw new BenchmarkManifestError("Benchmark manifest must be an object.");
  }

  const manifestObject = /** @type {Record<string, unknown>} */ (manifest);

  assertString(manifestObject, "id", true);
  assertString(manifestObject, "name", true);
  assertString(manifestObject, "version", true);
  assertString(manifestObject, "description", false);
  assertArray(manifestObject, "cases", true);

  const seenIds = new Set();
  for (const [index, case_] of manifestObject.cases.entries()) {
    validateBenchmarkCase(case_, index);
    const caseId = /** @type {BenchmarkCase} */ (case_).id;
    if (seenIds.has(caseId)) {
      throw new BenchmarkManifestError(
        `Duplicate benchmark case id "${caseId}" at index ${index}.`,
      );
    }
    seenIds.add(caseId);
  }
}

/**
 * @param {unknown} case_
 * @param {number} index
 */
function validateBenchmarkCase(case_, index) {
  if (case_ === null || typeof case_ !== "object") {
    throw new BenchmarkManifestError(`Benchmark case at index ${index} must be an object.`);
  }

  const caseObject = /** @type {Record<string, unknown>} */ (case_);
  assertString(caseObject, "id", true, `case[${index}]`);
  assertString(caseObject, "category", true, `case[${index}]`);
  assertString(caseObject, "difficulty", true, `case[${index}]`);
  assertString(caseObject, "description", false, `case[${index}]`);
  assertBoolean(caseObject, "enabled", true, `case[${index}]`);
  assertObject(caseObject, "inputs", true, `case[${index}]`);

  const caseId = /** @type {string} */ (caseObject.id);
  validateBenchmarkInputs(caseObject.inputs, caseId);

  if (caseObject.expected !== undefined && caseObject.expected !== null) {
    assertObject(caseObject, "expected", true, `case[${index}]`);
    validateBenchmarkExpected(caseObject.expected, caseId);
  }

  if (caseObject.qualitative !== undefined) {
    assertBoolean(caseObject, "qualitative", false, `case[${index}]`);
  }

  if (caseObject.pipeline !== undefined) {
    assertObject(caseObject, "pipeline", false, `case[${index}]`);
  }

  if (!VALID_DIFFICULTIES.has(/** @type {string} */ (caseObject.difficulty))) {
    throw new BenchmarkManifestError(
      `Invalid difficulty "${caseObject.difficulty}" for case "${caseId}". Expected one of: easy, medium, hard.`,
    );
  }
}

/**
 * @param {unknown} inputs
 * @param {string} caseId
 */
function validateBenchmarkInputs(inputs, caseId) {
  const inputsObject = /** @type {Record<string, unknown>} */ (inputs);
  assertString(inputsObject, "observationA", true, `case "${caseId}" inputs`);
  assertString(inputsObject, "observationB", true, `case "${caseId}" inputs`);
  assertColor(inputsObject, "backgroundA", `case "${caseId}" inputs`);
  assertColor(inputsObject, "backgroundB", `case "${caseId}" inputs`);
}

/**
 * @param {unknown} expected
 * @param {string} caseId
 */
function validateBenchmarkExpected(expected, caseId) {
  const expectedObject = /** @type {Record<string, unknown>} */ (expected);
  if (expectedObject.alpha !== undefined && expectedObject.alpha !== null) {
    assertString(expectedObject, "alpha", true, `case "${caseId}" expected`);
  }
  if (expectedObject.foreground !== undefined && expectedObject.foreground !== null) {
    assertString(expectedObject, "foreground", true, `case "${caseId}" expected`);
  }
}

/**
 * @param {Record<string, unknown>} value
 * @param {string} key
 * @param {string} context
 */
function assertColor(value, key, context) {
  const color = value[key];
  if (
    !Array.isArray(color) ||
    color.length !== 3 ||
    !color.every(
      (channel) =>
        typeof channel === "number" && Number.isFinite(channel) && channel >= 0 && channel <= 1,
    )
  ) {
    throw new BenchmarkManifestError(
      `${context}.${key} must be a linear RGB color [r, g, b] with each channel in [0, 1].`,
    );
  }
}

/**
 * @param {Record<string, unknown>} value
 * @param {string} key
 * @param {boolean} required
 * @param {string} [context]
 */
function assertString(value, key, required, context = "") {
  const prefix = context ? `${context}.` : "";
  const exists = value[key] !== undefined;
  if (required && !exists) {
    throw new BenchmarkManifestError(`${prefix}${key} is required.`);
  }
  if (exists && typeof value[key] !== "string") {
    throw new BenchmarkManifestError(`${prefix}${key} must be a string.`);
  }
}

/**
 * @param {Record<string, unknown>} value
 * @param {string} key
 * @param {boolean} required
 * @param {string} [context]
 */
function assertBoolean(value, key, required, context = "") {
  const prefix = context ? `${context}.` : "";
  const exists = value[key] !== undefined;
  if (required && !exists) {
    throw new BenchmarkManifestError(`${prefix}${key} is required.`);
  }
  if (exists && typeof value[key] !== "boolean") {
    throw new BenchmarkManifestError(`${prefix}${key} must be a boolean.`);
  }
}

/**
 * @param {Record<string, unknown>} value
 * @param {string} key
 * @param {boolean} required
 * @param {string} [context]
 */
function assertObject(value, key, required, context = "") {
  const prefix = context ? `${context}.` : "";
  const exists = value[key] !== undefined;
  if (required && !exists) {
    throw new BenchmarkManifestError(`${prefix}${key} is required.`);
  }
  if (exists && (value[key] === null || typeof value[key] !== "object")) {
    throw new BenchmarkManifestError(`${prefix}${key} must be an object.`);
  }
}

/**
 * @param {Record<string, unknown>} value
 * @param {string} key
 * @param {boolean} required
 * @param {string} [context]
 */
function assertArray(value, key, required, context = "") {
  const prefix = context ? `${context}.` : "";
  const exists = value[key] !== undefined;
  if (required && !exists) {
    throw new BenchmarkManifestError(`${prefix}${key} is required.`);
  }
  if (exists && !Array.isArray(value[key])) {
    throw new BenchmarkManifestError(`${prefix}${key} must be an array.`);
  }
}

/**
 * Run a benchmark suite and return a deterministic skeleton report.
 *
 * Phase 1: this prepares the resolved manifest metadata and leaves the metrics
 * array empty. It does not invoke the AlphaForge pipeline or compute scores.
 *
 * @param {string} suitePath - Absolute path to the manifest file.
 * @returns {Promise<BenchmarkReportSkeleton>} The skeleton report.
 */
export async function runBenchmarkSuite(suitePath) {
  const manifest = await loadBenchmarkManifest(suitePath);
  const resolved = resolveBenchmarkManifest(manifest, suitePath);

  return {
    suite: {
      id: resolved.id,
      name: resolved.name,
      version: resolved.version,
      description: resolved.description,
    },
    cases: resolved.cases.map((case_) => ({
      id: case_.id,
      category: case_.category,
      difficulty: case_.difficulty,
      enabled: case_.enabled,
      qualitative: case_.qualitative ?? false,
      resolvedInputs: case_.resolvedInputs,
      resolvedExpected: case_.resolvedExpected,
      metrics: [],
    })),
  };
}
