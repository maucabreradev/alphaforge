import { describe, expect, it } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const RUNNER_URL = new URL("../../benchmarks/runners/run.mjs", import.meta.url).href;
const SYNTHETIC_SUITE = join(REPO_ROOT, "benchmarks", "datasets", "synthetic.json");
const REAL_SUITE = join(REPO_ROOT, "benchmarks", "datasets", "real.json");

const {
  BenchmarkManifestError,
  loadBenchmarkManifest,
  resolveBenchmarkManifest,
  validateBenchmarkManifest,
} = await import(RUNNER_URL);

describe("benchmark dataset schema", () => {
  it("loads and validates the synthetic manifest", async () => {
    const manifest = await loadBenchmarkManifest(SYNTHETIC_SUITE);
    expect(manifest.id).toBe("alphaforge-synthetic-benchmark-suite");
    expect(manifest.name).toBe("AlphaForge Synthetic Benchmark Suite");
    expect(manifest.version).toBe("1.0.0");
    expect(manifest.cases).toBeInstanceOf(Array);
    expect(manifest.cases.length).toBeGreaterThan(0);
  });

  it("loads and validates the real manifest", async () => {
    const manifest = await loadBenchmarkManifest(REAL_SUITE);
    expect(manifest.id).toBe("alphaforge-real-benchmark-suite");
    expect(manifest.cases).toBeInstanceOf(Array);
    expect(manifest.cases.length).toBeGreaterThan(0);
  });

  it("resolves paths deterministically", async () => {
    const manifest = await loadBenchmarkManifest(SYNTHETIC_SUITE);
    const resolvedA = resolveBenchmarkManifest(manifest, SYNTHETIC_SUITE);
    const resolvedB = resolveBenchmarkManifest(manifest, SYNTHETIC_SUITE);

    expect(resolvedA).toEqual(resolvedB);
    for (const case_ of resolvedA.cases) {
      expect(case_.resolvedInputs.observationA).toBe(case_.resolvedInputs.observationA);
      expect(case_.resolvedInputs.observationA.startsWith(REPO_ROOT)).toBe(true);
      if (case_.resolvedExpected) {
        expect(case_.resolvedExpected.alpha.startsWith(REPO_ROOT)).toBe(true);
      }
    }
  });

  it("does not mutate the original manifest when resolving paths", async () => {
    const manifest = await loadBenchmarkManifest(SYNTHETIC_SUITE);
    const originalCase = structuredClone(manifest.cases[0]);
    resolveBenchmarkManifest(manifest, SYNTHETIC_SUITE);
    expect(manifest.cases[0]).toEqual(originalCase);
  });

  it("rejects a manifest with a missing id", () => {
    expect(() =>
      validateBenchmarkManifest({
        name: "test",
        version: "1.0.0",
        cases: [],
      }),
    ).toThrow(BenchmarkManifestError);
  });

  it("rejects a manifest with a missing cases array", () => {
    expect(() =>
      validateBenchmarkManifest({
        id: "test",
        name: "test",
        version: "1.0.0",
      }),
    ).toThrow(BenchmarkManifestError);
  });

  it("rejects a case with a duplicate id", () => {
    expect(() =>
      validateBenchmarkManifest({
        id: "test",
        name: "test",
        version: "1.0.0",
        cases: [
          {
            id: "same",
            category: "synthetic",
            difficulty: "easy",
            enabled: true,
            inputs: {
              observationA: "a.png",
              observationB: "b.png",
              backgroundA: [1, 1, 1],
              backgroundB: [0, 0, 0],
            },
          },
          {
            id: "same",
            category: "synthetic",
            difficulty: "easy",
            enabled: true,
            inputs: {
              observationA: "a.png",
              observationB: "b.png",
              backgroundA: [1, 1, 1],
              backgroundB: [0, 0, 0],
            },
          },
        ],
      }),
    ).toThrow(BenchmarkManifestError);
  });

  it("rejects an invalid difficulty", () => {
    expect(() =>
      validateBenchmarkManifest({
        id: "test",
        name: "test",
        version: "1.0.0",
        cases: [
          {
            id: "case-1",
            category: "synthetic",
            difficulty: "impossible",
            enabled: true,
            inputs: {
              observationA: "a.png",
              observationB: "b.png",
              backgroundA: [1, 1, 1],
              backgroundB: [0, 0, 0],
            },
          },
        ],
      }),
    ).toThrow(BenchmarkManifestError);
  });

  it("rejects a background color outside [0, 1]", () => {
    expect(() =>
      validateBenchmarkManifest({
        id: "test",
        name: "test",
        version: "1.0.0",
        cases: [
          {
            id: "case-1",
            category: "synthetic",
            difficulty: "easy",
            enabled: true,
            inputs: {
              observationA: "a.png",
              observationB: "b.png",
              backgroundA: [1.0, 1.0, 1.0],
              backgroundB: [255, 0, 0],
            },
          },
        ],
      }),
    ).toThrow(BenchmarkManifestError);
  });

  it("rejects an expected alpha that is not a string", () => {
    expect(() =>
      validateBenchmarkManifest({
        id: "test",
        name: "test",
        version: "1.0.0",
        cases: [
          {
            id: "case-1",
            category: "synthetic",
            difficulty: "easy",
            enabled: true,
            inputs: {
              observationA: "a.png",
              observationB: "b.png",
              backgroundA: [1, 1, 1],
              backgroundB: [0, 0, 0],
            },
            expected: {
              alpha: 123,
            },
          },
        ],
      }),
    ).toThrow(BenchmarkManifestError);
  });

  it("rejects an invalid JSON file", async () => {
    await expect(loadBenchmarkManifest(join(REPO_ROOT, "package.json"))).rejects.toThrow(
      BenchmarkManifestError,
    );
  });
});
