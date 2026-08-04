/**
 * @module
 *
 * Benchmark manifest derivation from fixture definitions.
 *
 * `benchmarks/datasets/synthetic.json` is a derived artifact: it is
 * regenerated from the fixture definitions and must not be edited by hand.
 * This module defines the deterministic mapping from definitions to manifest
 * cases so the committed manifest can never diverge from the fixture set.
 *
 * The generated cases satisfy the manifest schema validated by
 * `benchmarks/runners/run.mjs` (`validateBenchmarkManifest`).
 */

export const SYNTHETIC_SUITE_METADATA = {
  id: "alphaforge-synthetic-benchmark-suite",
  name: "AlphaForge Synthetic Benchmark Suite",
  version: "1.0.0",
  description:
    "Deterministic synthetic benchmarks with known ground truth for quantitative regression testing.",
};

/**
 * Asset file name for an observation.
 *
 * @param {string} id
 * @param {"a" | "b"} observation
 * @returns {string}
 */
export function observationFileName(id, observation) {
  return `${id}-${observation}.png`;
}

/**
 * Asset file name for a ground-truth output.
 *
 * @param {string} id
 * @param {"alpha" | "foreground"} kind
 * @returns {string}
 */
export function expectedFileName(id, kind) {
  return `${id}-${kind}.png`;
}

/**
 * Build the benchmark manifest case for a validated fixture definition.
 *
 * Paths are relative to `benchmarks/datasets/`, matching the layout of the
 * generated assets under `benchmarks/reconstruction/`.
 *
 * @param {Record<string, unknown>} definition - A validated fixture definition.
 * @returns {Record<string, unknown>} A benchmark manifest case.
 */
export function definitionToCase(definition) {
  const id = /** @type {string} */ (definition.id);
  return {
    id,
    category: definition.category,
    difficulty: definition.difficulty,
    enabled: definition.enabled,
    description: definition.description,
    inputs: {
      observationA: `../reconstruction/synthetic/${observationFileName(id, "a")}`,
      observationB: `../reconstruction/synthetic/${observationFileName(id, "b")}`,
      backgroundA: definition.backgroundA,
      backgroundB: definition.backgroundB,
    },
    expected: {
      alpha: `../reconstruction/expected/${expectedFileName(id, "alpha")}`,
      foreground: `../reconstruction/expected/${expectedFileName(id, "foreground")}`,
    },
  };
}

/**
 * Build the complete synthetic manifest from validated fixture definitions.
 *
 * Cases are sorted by id so the generated manifest is deterministic.
 *
 * @param {readonly Record<string, unknown>[]} definitions - Validated definitions.
 * @returns {Record<string, unknown>} The synthetic benchmark manifest.
 */
export function definitionsToManifest(definitions) {
  const cases = definitions
    .map((definition) => definitionToCase(definition))
    .sort((a, b) => {
      const aId = /** @type {string} */ (a.id);
      const bId = /** @type {string} */ (b.id);
      return aId < bId ? -1 : aId > bId ? 1 : 0;
    });

  return {
    ...SYNTHETIC_SUITE_METADATA,
    cases,
  };
}

/**
 * Serialize a manifest deterministically for file writing.
 *
 * @param {Record<string, unknown>} manifest
 * @returns {string} The manifest as a JSON string with a trailing newline.
 */
export function serializeManifest(manifest) {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}
