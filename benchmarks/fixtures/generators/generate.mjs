/**
 * Synthetic benchmark fixture generator entry point.
 *
 * Reads the committed fixture definitions under
 * `benchmarks/fixtures/synthetic/`, validates them, generates deterministic
 * assets (observations and ground truth) in linear RGB, and writes PNGs.
 *
 * In default mode the derived manifest `benchmarks/datasets/synthetic.json`
 * is regenerated from the definitions. Pass `--out <directory>` to write
 * assets to a custom directory without touching the committed manifest (used
 * by tests).
 *
 * Usage:
 *   pnpm build
 *   node benchmarks/fixtures/generators/generate.mjs
 *   node benchmarks/fixtures/generators/generate.mjs --out /tmp/alphaforge-fixtures
 *
 * The generator consumes only the public AlphaForge API (`dist/index.js`),
 * `sharp`, and Node built-ins. It never imports from `src/`, `validation/`,
 * or `scripts/`.
 */

import { readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { applyContamination, composeObservation, renderForeground } from "./composite.mjs";
import { validateFixtureDefinition } from "./definitions.mjs";
import { writeAlphaPng, writeForegroundPng, writeObservationPng } from "./encode.mjs";
import { definitionsToManifest, serializeManifest } from "./manifest.mjs";
import { buildAlphaShape } from "./shapes.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));

const REPO_ROOT = resolve(__dirname, "..", "..", "..");
const DEFINITIONS_DIR = join(REPO_ROOT, "benchmarks", "fixtures", "synthetic");
const DEFAULT_SYNTHETIC_DIR = join(REPO_ROOT, "benchmarks", "reconstruction", "synthetic");
const DEFAULT_EXPECTED_DIR = join(REPO_ROOT, "benchmarks", "reconstruction", "expected");
const DEFAULT_MANIFEST_PATH = join(REPO_ROOT, "benchmarks", "datasets", "synthetic.json");

/**
 * Error thrown when fixture generation fails.
 */
export class FixtureGenerationError extends Error {
  /**
   * @param {string} message
   * @param {Record<string, unknown>} [context]
   */
  constructor(message, context = {}) {
    super(message);
    this.name = "FixtureGenerationError";
    this.context = context;
  }
}

/**
 * Recursively collect fixture definition file paths.
 *
 * @param {string} directory
 * @returns {Promise<string[]>} Absolute paths to `*.json` files, sorted.
 */
async function findDefinitionFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await findDefinitionFiles(path)));
    } else if (entry.isFile() && entry.name.endsWith(".json")) {
      results.push(path);
    }
  }
  return results.sort();
}

/**
 * Load and validate every fixture definition.
 *
 * @param {string} directory
 * @returns {Promise<Array<{ definition: Record<string, unknown>; path: string }>>}
 * @throws {FixtureGenerationError} When any definition is invalid or ids repeat.
 */
export async function loadFixtureDefinitions(directory) {
  const paths = await findDefinitionFiles(directory);

  const loaded = [];
  const errors = [];
  for (const path of paths) {
    let parsed;
    try {
      parsed = JSON.parse(await readFile(path, "utf-8"));
    } catch (error) {
      errors.push(
        new FixtureGenerationError(`Unable to parse fixture definition "${path}".`, {
          cause: error,
        }),
      );
      continue;
    }
    try {
      loaded.push({ definition: validateFixtureDefinition(parsed, path), path });
    } catch (error) {
      errors.push(error);
    }
  }

  if (errors.length > 0) {
    const details = errors.map((error) => `  - ${error.message}`).join("\n");
    throw new FixtureGenerationError(`Invalid fixture definitions (${errors.length}):\n${details}`);
  }

  const seenIds = new Set();
  for (const { definition } of loaded) {
    const id = /** @type {string} */ (definition.id);
    if (seenIds.has(id)) {
      throw new FixtureGenerationError(`Duplicate fixture definition id "${id}".`);
    }
    seenIds.add(id);
  }

  return loaded;
}

/**
 * Generate all fixture assets for a single definition.
 *
 * @param {Record<string, unknown>} definition - A validated definition.
 * @param {string} syntheticDir - Directory for observation PNGs.
 * @param {string} expectedDir - Directory for ground-truth PNGs.
 * @returns {Promise<{ id: string; files: string[] }>}
 */
export async function generateFixtureAssets(definition, syntheticDir, expectedDir) {
  const id = /** @type {string} */ (definition.id);
  const width = /** @type {number} */ (definition.width);
  const height = /** @type {number} */ (definition.height);
  const backgroundA = /** @type {readonly [number, number, number]} */ (definition.backgroundA);
  const backgroundB = /** @type {readonly [number, number, number]} */ (definition.backgroundB);

  const alpha = buildAlphaShape(
    /** @type {Record<string, unknown>} */ (definition.shape),
    width,
    height,
  );
  const foreground = renderForeground(
    /** @type {Record<string, unknown>} */ (definition.foreground),
    width,
    height,
  );

  let observationA = composeObservation(alpha, foreground, backgroundA, width, height);
  let observationB = composeObservation(alpha, foreground, backgroundB, width, height);

  if (definition.contamination !== undefined) {
    observationA = applyContamination(
      /** @type {Record<string, unknown>} */ (definition.contamination),
      observationA,
      alpha,
      backgroundA,
      width,
      height,
    );
    observationB = applyContamination(
      /** @type {Record<string, unknown>} */ (definition.contamination),
      observationB,
      alpha,
      backgroundB,
      width,
      height,
    );
  }

  const files = [
    await writeObservationPng(observationA, width, height, join(syntheticDir, `${id}-a.png`)),
    await writeObservationPng(observationB, width, height, join(syntheticDir, `${id}-b.png`)),
    await writeAlphaPng(alpha, width, height, join(expectedDir, `${id}-alpha.png`)),
    await writeForegroundPng(foreground, width, height, join(expectedDir, `${id}-foreground.png`)),
  ];

  return { id, files };
}

/**
 * Generate every fixture.
 *
 * @param {string} [definitionsDir]
 * @param {string} [syntheticDir]
 * @param {string} [expectedDir]
 * @param {boolean} [writeManifest] - Regenerate the committed dataset manifest.
 * @returns {Promise<{ generated: Array<{ id: string; files: string[] }>; manifestPath: string | null }>}
 */
export async function generateFixtures(
  definitionsDir = DEFINITIONS_DIR,
  syntheticDir = DEFAULT_SYNTHETIC_DIR,
  expectedDir = DEFAULT_EXPECTED_DIR,
  writeManifest = true,
) {
  const loaded = await loadFixtureDefinitions(definitionsDir);

  const generated = [];
  for (const { definition } of loaded) {
    generated.push(await generateFixtureAssets(definition, syntheticDir, expectedDir));
  }

  let manifestPath = null;
  if (writeManifest) {
    const manifest = definitionsToManifest(loaded.map(({ definition }) => definition));
    manifestPath = DEFAULT_MANIFEST_PATH;
    await writeFile(manifestPath, serializeManifest(manifest), "utf-8");
  }

  return { generated, manifestPath };
}

/**
 * @returns {{ outDir: string | null }}
 */
function parseArguments() {
  const args = process.argv.slice(2);
  let outDir = null;
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--out") {
      outDir = args[index + 1];
      if (!outDir) {
        throw new FixtureGenerationError("The --out flag requires a directory argument.");
      }
      index += 1;
    } else {
      throw new FixtureGenerationError(`Unknown argument "${args[index]}".`);
    }
  }
  return { outDir };
}

async function main() {
  const { outDir } = parseArguments();

  if (outDir !== null) {
    const syntheticDir = resolve(outDir);
    const { generated } = await generateFixtures(
      DEFINITIONS_DIR,
      syntheticDir,
      syntheticDir,
      false,
    );
    const fileCount = generated.reduce((total, fixture) => total + fixture.files.length, 0);
    console.log(`Generated ${generated.length} fixtures (${fileCount} files) in ${syntheticDir}`);
    return;
  }

  const { generated, manifestPath } = await generateFixtures();
  const fileCount = generated.reduce((total, fixture) => total + fixture.files.length, 0);
  console.log(`Generated ${generated.length} fixtures (${fileCount} files).`);
  console.log(`Wrote manifest: ${manifestPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
