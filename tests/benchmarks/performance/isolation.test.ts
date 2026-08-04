import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const REPO_ROOT = dirname(dirname(dirname(dirname(fileURLToPath(import.meta.url)))));
const PERFORMANCE_DIR = join(REPO_ROOT, "benchmarks", "performance");
const RUNNERS_DIR = join(REPO_ROOT, "benchmarks", "runners");
const REGRESSION_DIR = join(REPO_ROOT, "benchmarks", "regression");
const METRICS_DIR = join(REPO_ROOT, "benchmarks", "metrics");
const GENERATORS_DIR = join(REPO_ROOT, "benchmarks", "fixtures", "generators");

/**
 * The only module outside `benchmarks/performance/` that performance modules
 * may import: the runner entry point they measure (ADR-021).
 */
const APPROVED_RUNNER_IMPORT = "../runners/run.mjs";

function extractImports(source: string): string[] {
  return [...source.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);
}

function resolveRelative(sourceName: string, importerPath: string): string | null {
  if (!sourceName.startsWith("./") && !sourceName.startsWith("../")) {
    return null;
  }
  return new URL(sourceName, `file://${importerPath}`).pathname;
}

async function listModules(directory: string): Promise<string[]> {
  return (await readdir(directory)).filter((name) => name.endsWith(".mjs"));
}

describe("performance module isolation", () => {
  it("allows only node built-ins, siblings, and the approved runner import", async () => {
    const files = await listModules(PERFORMANCE_DIR);
    expect(files.length).toBeGreaterThanOrEqual(5);

    for (const name of files) {
      const source = await readFile(join(PERFORMANCE_DIR, name), "utf-8");
      for (const sourceName of extractImports(source)) {
        if (sourceName.startsWith("node:")) {
          continue;
        }
        if (sourceName === APPROVED_RUNNER_IMPORT) {
          continue;
        }
        const resolved = resolveRelative(sourceName, join(PERFORMANCE_DIR, name));
        expect(resolved, `${name} imports a bare non-node module: ${sourceName}`).not.toBeNull();
        expect(
          resolved?.startsWith(PERFORMANCE_DIR),
          `${name} imports outside benchmarks/performance/: ${sourceName}`,
        ).toBe(true);
      }
    }
  });

  it("never imports the public API, src, validation, scripts, fixtures, metrics, or regression", async () => {
    const files = await listModules(PERFORMANCE_DIR);

    for (const name of files) {
      const source = await readFile(join(PERFORMANCE_DIR, name), "utf-8");
      for (const sourceName of extractImports(source)) {
        expect(sourceName, `${name} imports the public API: ${sourceName}`).not.toContain(
          "dist/index.js",
        );
        expect(sourceName, `${name} imports src: ${sourceName}`).not.toMatch(/(^|\/)src\//);
        expect(sourceName, `${name} imports validation: ${sourceName}`).not.toMatch(
          /(^|\/)validation\//,
        );
        expect(sourceName, `${name} imports scripts: ${sourceName}`).not.toMatch(/(^|\/)scripts\//);
        expect(sourceName, `${name} imports fixtures: ${sourceName}`).not.toMatch(
          /(^|\/)fixtures\//,
        );
        expect(sourceName, `${name} imports metrics: ${sourceName}`).not.toMatch(/(^|\/)metrics\//);
        expect(sourceName, `${name} imports regression: ${sourceName}`).not.toMatch(
          /(^|\/)regression\//,
        );
      }
    }
  });

  it("keeps the performance subsystem a leaf: no other benchmark module imports it", async () => {
    for (const directory of [RUNNERS_DIR, REGRESSION_DIR, METRICS_DIR, GENERATORS_DIR]) {
      const files = await listModules(directory);
      for (const name of files) {
        const source = await readFile(join(directory, name), "utf-8");
        for (const sourceName of extractImports(source)) {
          expect(sourceName, `${directory}/${name} imports performance: ${sourceName}`).not.toMatch(
            /(^|\/)performance\//,
          );
        }
      }
    }
  });
});
