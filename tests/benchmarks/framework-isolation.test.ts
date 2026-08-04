import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const METRICS_DIR = join(REPO_ROOT, "benchmarks", "metrics");
const GENERATORS_DIR = join(REPO_ROOT, "benchmarks", "fixtures", "generators");

/**
 * The generator module that consumes the public API, the single approved
 * access point for the fixture generators (ADR-019).
 */
const APPROVED_PUBLIC_API_IMPORTER = "encode.mjs";

function extractImports(source: string): string[] {
  return [...source.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);
}

function resolveRelative(sourceName: string, importerPath: string): string | null {
  if (!sourceName.startsWith("./") && !sourceName.startsWith("../")) {
    return null;
  }
  return new URL(sourceName, `file://${importerPath}`).pathname;
}

/**
 * List every metric module, including the shared helpers directory.
 */
async function listMetricModules(): Promise<string[]> {
  const topLevel = (await readdir(METRICS_DIR)).filter((name) => name.endsWith(".mjs"));
  const helpers = (await readdir(join(METRICS_DIR, "helpers"))).filter((name) =>
    name.endsWith(".mjs"),
  );
  return [...topLevel.map((name) => name), ...helpers.map((name) => join("helpers", name))];
}

async function readModule(dir: string, name: string): Promise<string> {
  return readFile(join(dir, name), "utf-8");
}

describe("benchmark metrics isolation", () => {
  it("allows only node built-ins and sibling imports inside benchmarks/metrics", async () => {
    const files = await listMetricModules();
    expect(files.length).toBeGreaterThanOrEqual(7);

    for (const name of files) {
      const source = await readModule(METRICS_DIR, name);
      for (const sourceName of extractImports(source)) {
        if (sourceName.startsWith("node:")) {
          continue;
        }
        const resolved = resolveRelative(sourceName, join(METRICS_DIR, name));
        expect(resolved, `${name} imports a bare non-node module: ${sourceName}`).not.toBeNull();
        expect(
          resolved?.startsWith(METRICS_DIR),
          `${name} imports outside benchmarks/metrics/: ${sourceName}`,
        ).toBe(true);
      }
    }
  });

  it("never imports src, validation, scripts, runners, fixtures, regression, or the public API", async () => {
    const files = await listMetricModules();

    for (const name of files) {
      const source = await readModule(METRICS_DIR, name);
      for (const sourceName of extractImports(source)) {
        expect(sourceName, `${name} imports the public API: ${sourceName}`).not.toContain(
          "dist/index.js",
        );
        expect(sourceName, `${name} imports src: ${sourceName}`).not.toMatch(/(^|\/)src\//);
        expect(sourceName, `${name} imports validation: ${sourceName}`).not.toMatch(
          /(^|\/)validation\//,
        );
        expect(sourceName, `${name} imports scripts: ${sourceName}`).not.toMatch(/(^|\/)scripts\//);
        expect(sourceName, `${name} imports runners: ${sourceName}`).not.toMatch(/(^|\/)runners\//);
        expect(sourceName, `${name} imports fixtures: ${sourceName}`).not.toMatch(
          /(^|\/)fixtures\//,
        );
        expect(sourceName, `${name} imports regression: ${sourceName}`).not.toMatch(
          /(^|\/)regression\//,
        );
      }
    }
  });
});

describe("benchmark fixture generator isolation", () => {
  it("imports only node built-ins, sharp, siblings, and the approved public API", async () => {
    const files = (await readdir(GENERATORS_DIR)).filter((name) => name.endsWith(".mjs"));
    expect(files.length).toBeGreaterThanOrEqual(6);

    for (const name of files) {
      const source = await readModule(GENERATORS_DIR, name);
      for (const sourceName of extractImports(source)) {
        if (sourceName.startsWith("node:")) {
          continue;
        }
        if (sourceName === "sharp") {
          // Approved external dependency (ADR-019).
          continue;
        }
        if (sourceName.includes("dist/index.js")) {
          // Approved public API access point (ADR-019).
          continue;
        }
        const resolved = resolveRelative(sourceName, join(GENERATORS_DIR, name));
        expect(
          resolved,
          `${name} imports an unauthorized bare module: ${sourceName}`,
        ).not.toBeNull();
        expect(
          resolved?.startsWith(GENERATORS_DIR),
          `${name} imports outside benchmarks/fixtures/generators/: ${sourceName}`,
        ).toBe(true);
      }
    }
  });

  it("keeps the public API import confined to the approved access point", async () => {
    const files = (await readdir(GENERATORS_DIR)).filter((name) => name.endsWith(".mjs"));

    const distImporters = [];
    for (const name of files) {
      const source = await readModule(GENERATORS_DIR, name);
      const imports = extractImports(source);
      if (imports.some((sourceName) => sourceName.includes("dist/index.js"))) {
        distImporters.push(name);
      }
    }

    expect(distImporters).toEqual([APPROVED_PUBLIC_API_IMPORTER]);
  });

  it("never imports src, validation, scripts, runners, metrics, or regression", async () => {
    const files = (await readdir(GENERATORS_DIR)).filter((name) => name.endsWith(".mjs"));

    for (const name of files) {
      const source = await readModule(GENERATORS_DIR, name);
      for (const sourceName of extractImports(source)) {
        expect(sourceName, `${name} imports src: ${sourceName}`).not.toMatch(/(^|\/)src\//);
        expect(sourceName, `${name} imports validation: ${sourceName}`).not.toMatch(
          /(^|\/)validation\//,
        );
        expect(sourceName, `${name} imports scripts: ${sourceName}`).not.toMatch(/(^|\/)scripts\//);
        expect(sourceName, `${name} imports runners: ${sourceName}`).not.toMatch(/(^|\/)runners\//);
        expect(sourceName, `${name} imports metrics: ${sourceName}`).not.toMatch(/(^|\/)metrics\//);
        expect(sourceName, `${name} imports regression: ${sourceName}`).not.toMatch(
          /(^|\/)regression\//,
        );
      }
    }
  });
});
