import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const REPO_ROOT = dirname(dirname(dirname(dirname(fileURLToPath(import.meta.url)))));
const REGRESSION_DIR = join(REPO_ROOT, "benchmarks", "regression");

function extractImports(source: string): string[] {
  return [...source.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);
}

function resolveRelative(sourceName: string, importerPath: string): string | null {
  if (!sourceName.startsWith("./") && !sourceName.startsWith("../")) {
    return null;
  }
  return new URL(sourceName, `file://${importerPath}`).pathname;
}

describe("golden regression module isolation", () => {
  it("never imports the public API, src, validation, scripts, or fixtures", async () => {
    const files = (await readdir(REGRESSION_DIR)).filter((name) => name.endsWith(".mjs"));
    expect(files.length).toBeGreaterThanOrEqual(5);

    for (const name of files) {
      const source = await readFile(join(REGRESSION_DIR, name), "utf-8");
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
        expect(sourceName, `${name} imports runners: ${sourceName}`).not.toMatch(/(^|\/)runners\//);
      }
    }
  });

  it("allows only node built-ins and sibling imports inside benchmarks/regression", async () => {
    const files = (await readdir(REGRESSION_DIR)).filter((name) => name.endsWith(".mjs"));

    for (const name of files) {
      const source = await readFile(join(REGRESSION_DIR, name), "utf-8");
      for (const sourceName of extractImports(source)) {
        if (sourceName.startsWith("node:")) {
          continue;
        }
        const resolved = resolveRelative(sourceName, join(REGRESSION_DIR, name));
        expect(resolved, `${name} imports a bare non-node module: ${sourceName}`).not.toBeNull();
        expect(
          resolved?.startsWith(REGRESSION_DIR),
          `${name} imports outside benchmarks/regression/: ${sourceName}`,
        ).toBe(true);
      }
    }
  });

  it("exports the full public surface of the regression layer", async () => {
    const comparator = await import(
      new URL("../../../benchmarks/regression/comparator.mjs", import.meta.url).href
    );
    const types = await import(
      new URL("../../../benchmarks/regression/types.mjs", import.meta.url).href
    );
    const extract = await import(
      new URL("../../../benchmarks/regression/extract.mjs", import.meta.url).href
    );
    const regressionReport = await import(
      new URL("../../../benchmarks/regression/report.mjs", import.meta.url).href
    );

    expect(comparator).toHaveProperty("compareReportToGolden");
    expect(comparator).toHaveProperty("classifyScore");
    expect(types).toHaveProperty("assertGoldenBaseline");
    expect(types).toHaveProperty("GoldenError");
    expect(types).toHaveProperty("roundScore");
    expect(extract).toHaveProperty("extractGoldenBaseline");
    expect(regressionReport).toHaveProperty("serializeComparison");
    expect(regressionReport).toHaveProperty("summarizeComparison");
  });
});
