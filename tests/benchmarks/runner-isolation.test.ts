import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const RUNNERS_DIR = join(REPO_ROOT, "benchmarks", "runners");
const BENCHMARKS_DIR = join(REPO_ROOT, "benchmarks");

const ADAPTER_FILE = "alphaforge-adapter.mjs";

function extractImports(source: string): string[] {
  return [...source.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);
}

function resolveRelative(sourceName: string, importerPath: string): string | null {
  if (!sourceName.startsWith("./") && !sourceName.startsWith("../")) {
    return null;
  }
  return new URL(sourceName, `file://${importerPath}`).pathname;
}

describe("benchmark runner isolation", () => {
  it("keeps dist imports confined to the public API adapter", async () => {
    const files = (await readdir(RUNNERS_DIR)).filter((name) => name.endsWith(".mjs"));
    expect(files.length).toBeGreaterThanOrEqual(6);

    const distImporters = [];
    for (const name of files) {
      const source = await readFile(join(RUNNERS_DIR, name), "utf-8");
      const imports = extractImports(source);
      if (imports.some((sourceName) => sourceName.includes("dist/index.js"))) {
        distImporters.push(name);
      }
    }

    expect(distImporters).toEqual([ADAPTER_FILE]);
  });

  it("allows only node built-ins and relative imports inside benchmarks/", async () => {
    const files = (await readdir(RUNNERS_DIR)).filter((name) => name.endsWith(".mjs"));

    for (const name of files) {
      const source = await readFile(join(RUNNERS_DIR, name), "utf-8");
      for (const sourceName of extractImports(source)) {
        if (sourceName.startsWith("node:")) {
          continue;
        }
        if (sourceName.includes("dist/index.js")) {
          // Confined to the adapter by the test above.
          expect(name).toBe(ADAPTER_FILE);
          continue;
        }
        const resolved = resolveRelative(sourceName, join(RUNNERS_DIR, name));
        expect(resolved, `${name} imports a bare non-node module: ${sourceName}`).not.toBeNull();
        expect(
          resolved?.startsWith(BENCHMARKS_DIR),
          `${name} imports outside benchmarks/: ${sourceName}`,
        ).toBe(true);
      }
    }
  });

  it("never imports from src/, validation/, scripts/, or fixture generators", async () => {
    const files = (await readdir(RUNNERS_DIR)).filter((name) => name.endsWith(".mjs"));

    for (const name of files) {
      const source = await readFile(join(RUNNERS_DIR, name), "utf-8");
      const imports = extractImports(source);

      for (const sourceName of imports) {
        expect(sourceName, `${name} imports src: ${sourceName}`).not.toMatch(/(^|\/)src\//);
        expect(sourceName, `${name} imports validation: ${sourceName}`).not.toMatch(
          /(^|\/)validation\//,
        );
        expect(sourceName, `${name} imports scripts: ${sourceName}`).not.toMatch(/(^|\/)scripts\//);
        expect(sourceName, `${name} imports fixtures: ${sourceName}`).not.toMatch(
          /(^|\/)fixtures\//,
        );
      }
    }
  });

  it("exposes only the required public API surface through the adapter", async () => {
    const adapterSource = await readFile(join(RUNNERS_DIR, ADAPTER_FILE), "utf-8");
    const imports = extractImports(adapterSource);

    expect(imports.filter((sourceName) => sourceName.includes("dist/index.js"))).toHaveLength(1);

    const importMatch = adapterSource.match(
      /import\s*\{([\s\S]*?)\}\s*from\s*["'][^"']*dist\/index\.js["']/,
    );
    expect(importMatch).not.toBeNull();
    const namedExports = importMatch?.[1]
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean);

    expect(namedExports).toContain("VERSION");
    expect(namedExports).toContain("loadImage");
    expect(namedExports).toContain("reconstructPipeline");
    expect(namedExports).toContain("srgbToLinear");
  });
});
