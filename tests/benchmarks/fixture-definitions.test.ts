import { describe, expect, it } from "vitest";
import { readFile, readdir } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

const DEFINITIONS_URL = new URL(
  "../../benchmarks/fixtures/generators/definitions.mjs",
  import.meta.url,
).href;
const MANIFEST_URL = new URL("../../benchmarks/fixtures/generators/manifest.mjs", import.meta.url)
  .href;
const RUNNER_URL = new URL("../../benchmarks/runners/run.mjs", import.meta.url).href;

const { FixtureDefinitionError, FIXTURE_CATEGORIES, validateFixtureDefinition } = await import(
  DEFINITIONS_URL
);
const { definitionsToManifest, serializeManifest } = await import(MANIFEST_URL);
const { loadBenchmarkManifest } = await import(RUNNER_URL);

const DEFINITIONS_DIR = join(REPO_ROOT, "benchmarks", "fixtures", "synthetic");
const SYNTHETIC_SUITE = join(REPO_ROOT, "benchmarks", "datasets", "synthetic.json");

function baseDefinition(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "test-fixture-001",
    category: "alpha",
    difficulty: "easy",
    enabled: true,
    description: "Test fixture.",
    purpose: "alpha-geometry",
    width: 16,
    height: 16,
    backgroundA: [1, 1, 1],
    backgroundB: [0, 0, 0],
    shape: {
      type: "disc",
      center: [8, 8],
      innerRadius: 4,
      outerRadius: 6,
      opacity: 1,
    },
    foreground: {
      type: "solid",
      color: [0.5, 0.25, 0.75],
    },
    ...overrides,
  };
}

async function findAllDefinitions(): Promise<string[]> {
  async function walk(directory: string): Promise<string[]> {
    const entries = await readdir(directory, { withFileTypes: true });
    const results: string[] = [];
    for (const entry of entries) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) {
        results.push(...(await walk(path)));
      } else if (entry.isFile() && entry.name.endsWith(".json")) {
        results.push(path);
      }
    }
    return results.sort();
  }
  return walk(DEFINITIONS_DIR);
}

describe("fixture definition schema", () => {
  it("accepts a valid definition", () => {
    const definition = baseDefinition();
    expect(validateFixtureDefinition(definition, "test.json")).toBe(definition);
  });

  it("rejects a non-object definition", () => {
    expect(() => validateFixtureDefinition(null, "test.json")).toThrow(FixtureDefinitionError);
    expect(() => validateFixtureDefinition([], "test.json")).toThrow(FixtureDefinitionError);
  });

  it("rejects a missing or malformed id", () => {
    const withoutId = baseDefinition();
    delete withoutId.id;
    expect(() => validateFixtureDefinition(withoutId)).toThrow(FixtureDefinitionError);

    expect(() => validateFixtureDefinition(baseDefinition({ id: "Bad ID" }))).toThrow(
      FixtureDefinitionError,
    );
    expect(() => validateFixtureDefinition(baseDefinition({ id: "trailing-" }))).toThrow(
      FixtureDefinitionError,
    );
    expect(() => validateFixtureDefinition(baseDefinition({ id: 42 }))).toThrow(
      FixtureDefinitionError,
    );
  });

  it("rejects an unknown category or difficulty", () => {
    expect(() => validateFixtureDefinition(baseDefinition({ category: "unknown" }))).toThrow(
      FixtureDefinitionError,
    );
    expect(() => validateFixtureDefinition(baseDefinition({ difficulty: "impossible" }))).toThrow(
      FixtureDefinitionError,
    );
  });

  it("rejects a non-boolean enabled flag", () => {
    expect(() => validateFixtureDefinition(baseDefinition({ enabled: "yes" }))).toThrow(
      FixtureDefinitionError,
    );
  });

  it("rejects missing purpose or description", () => {
    const withoutPurpose = baseDefinition();
    delete withoutPurpose.purpose;
    expect(() => validateFixtureDefinition(withoutPurpose)).toThrow(FixtureDefinitionError);

    const withoutDescription = baseDefinition();
    delete withoutDescription.description;
    expect(() => validateFixtureDefinition(withoutDescription)).toThrow(FixtureDefinitionError);
  });

  it("rejects invalid dimensions", () => {
    expect(() => validateFixtureDefinition(baseDefinition({ width: 0 }))).toThrow(
      FixtureDefinitionError,
    );
    expect(() => validateFixtureDefinition(baseDefinition({ height: 1.5 }))).toThrow(
      FixtureDefinitionError,
    );
  });

  it("rejects out-of-range or malformed background colors", () => {
    expect(() => validateFixtureDefinition(baseDefinition({ backgroundA: [1, 1] }))).toThrow(
      FixtureDefinitionError,
    );
    expect(() => validateFixtureDefinition(baseDefinition({ backgroundB: [2, 0, 0] }))).toThrow(
      FixtureDefinitionError,
    );
  });

  it("rejects an unknown shape type", () => {
    expect(() => validateFixtureDefinition(baseDefinition({ shape: { type: "blob" } }))).toThrow(
      FixtureDefinitionError,
    );
  });

  it("rejects a disc with missing or inverted radii", () => {
    const disc = baseDefinition().shape as Record<string, unknown>;
    expect(() =>
      validateFixtureDefinition(baseDefinition({ shape: { ...disc, innerRadius: undefined } })),
    ).toThrow(FixtureDefinitionError);
    expect(() =>
      validateFixtureDefinition(baseDefinition({ shape: { ...disc, outerRadius: 3 } })),
    ).toThrow(FixtureDefinitionError);
    expect(() =>
      validateFixtureDefinition(baseDefinition({ shape: { ...disc, opacity: 2 } })),
    ).toThrow(FixtureDefinitionError);
  });

  it("rejects a polygon with fewer than three sides", () => {
    const polygon = {
      type: "polygon",
      center: [8, 8],
      sides: 2,
      innerRadius: 4,
      outerRadius: 6,
      rotationDeg: 0,
      opacity: 1,
    };
    expect(() => validateFixtureDefinition(baseDefinition({ shape: polygon }))).toThrow(
      FixtureDefinitionError,
    );
  });

  it("rejects malformed hair line segments", () => {
    const hairLines = {
      type: "hairLines",
      segments: [[0, 0, 4]],
      halfWidth: 0.6,
      opacity: 1,
    };
    expect(() => validateFixtureDefinition(baseDefinition({ shape: hairLines }))).toThrow(
      FixtureDefinitionError,
    );
  });

  it("rejects a degenerate linear gradient", () => {
    const gradient = {
      type: "linearGradient",
      start: [4, 4],
      end: [4, 4],
      startAlpha: 0,
      endAlpha: 1,
    };
    expect(() => validateFixtureDefinition(baseDefinition({ shape: gradient }))).toThrow(
      FixtureDefinitionError,
    );
  });

  it("rejects an unknown foreground type", () => {
    expect(() =>
      validateFixtureDefinition(baseDefinition({ foreground: { type: "checker" } })),
    ).toThrow(FixtureDefinitionError);
  });

  it("rejects a solid foreground without a color", () => {
    expect(() =>
      validateFixtureDefinition(baseDefinition({ foreground: { type: "solid" } })),
    ).toThrow(FixtureDefinitionError);
  });

  it("rejects an unknown contamination type or out-of-range strength", () => {
    expect(() =>
      validateFixtureDefinition(
        baseDefinition({
          contamination: { type: "explosion", strength: 0.3 },
        }),
      ),
    ).toThrow(FixtureDefinitionError);
    expect(() =>
      validateFixtureDefinition(
        baseDefinition({
          contamination: { type: "color-spill", strength: 1.5 },
        }),
      ),
    ).toThrow(FixtureDefinitionError);
  });

  it("accepts an optional color-spill contamination", () => {
    const definition = baseDefinition({
      contamination: { type: "color-spill", strength: 0.3 },
    });
    expect(validateFixtureDefinition(definition)).toBe(definition);
  });

  it("does not mutate the definition while validating", () => {
    const definition = baseDefinition();
    const snapshot = structuredClone(definition);
    validateFixtureDefinition(definition);
    expect(definition).toEqual(snapshot);
  });
});

describe("committed fixture definitions", () => {
  it("contains definitions in every category", async () => {
    const paths = await findAllDefinitions();
    expect(paths.length).toBeGreaterThanOrEqual(10);

    const categories = new Set(
      paths.map((path) => {
        const relativePath = relative(DEFINITIONS_DIR, path);
        return relativePath.split("/")[0];
      }),
    );
    for (const category of FIXTURE_CATEGORIES) {
      expect(categories.has(category), `missing category ${category}`).toBe(true);
    }
  });

  it("validates every committed definition", async () => {
    const paths = await findAllDefinitions();
    for (const path of paths) {
      const parsed = JSON.parse(await readFile(path, "utf-8"));
      expect(() => validateFixtureDefinition(parsed, path)).not.toThrow();
    }
  });

  it("uses unique ids across all definitions", async () => {
    const paths = await findAllDefinitions();
    const ids = new Set<string>();
    for (const path of paths) {
      const parsed = JSON.parse(await readFile(path, "utf-8")) as { id: string };
      expect(ids.has(parsed.id), `duplicate id ${parsed.id}`).toBe(false);
      ids.add(parsed.id);
    }
  });

  it("keeps the derived manifest consistent with the definitions", async () => {
    const paths = await findAllDefinitions();
    const definitions = [];
    for (const path of paths) {
      definitions.push(JSON.parse(await readFile(path, "utf-8")));
    }

    const manifest = await loadBenchmarkManifest(SYNTHETIC_SUITE);
    const manifestCases = manifest.cases as Array<Record<string, unknown>>;
    const caseById = new Map(manifestCases.map((case_) => [case_.id, case_]));

    expect(manifestCases.length).toBe(definitions.length);
    for (const definition of definitions) {
      const case_ = caseById.get(definition.id);
      expect(case_, `missing manifest case for ${definition.id}`).toBeDefined();
      expect(case_?.category).toBe(definition.category);
      expect(case_?.difficulty).toBe(definition.difficulty);
      expect(case_?.enabled).toBe(definition.enabled);
      expect(case_?.inputs?.backgroundA).toEqual(definition.backgroundA);
      expect(case_?.inputs?.backgroundB).toEqual(definition.backgroundB);
    }
  });

  it("serializes the manifest deterministically with sorted cases", async () => {
    const paths = await findAllDefinitions();
    const definitions = [];
    for (const path of paths) {
      definitions.push(JSON.parse(await readFile(path, "utf-8")));
    }

    const first = definitionsToManifest(definitions);
    const second = definitionsToManifest(definitions);
    expect(serializeManifest(first)).toBe(serializeManifest(second));

    const ids = first.cases.map((case_: { id: string }) => case_.id);
    const sorted = [...ids].sort();
    expect(ids).toEqual(sorted);
  });
});
