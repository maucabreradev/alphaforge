import { describe, expect, it } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const RUNNER_URL = new URL("../../benchmarks/runners/run.mjs", import.meta.url).href;
const SYNTHETIC_SUITE = join(REPO_ROOT, "benchmarks", "datasets", "synthetic.json");
const REAL_SUITE = join(REPO_ROOT, "benchmarks", "datasets", "real.json");

const { runBenchmarkSuite } = await import(RUNNER_URL);

describe("benchmark runner skeleton", () => {
  it("produces deterministic metadata for the synthetic suite", async () => {
    const reportA = await runBenchmarkSuite(SYNTHETIC_SUITE);
    const reportB = await runBenchmarkSuite(SYNTHETIC_SUITE);
    expect(reportA).toEqual(reportB);
  });

  it("preserves synthetic case identifiers and categories", async () => {
    const report = await runBenchmarkSuite(SYNTHETIC_SUITE);
    expect(report.suite.id).toBe("alphaforge-synthetic-benchmark-suite");
    expect(report.cases).toHaveLength(15);
    expect(report.cases.map((case_) => case_.id)).toContain("simple-disc");
    expect(report.cases.map((case_) => case_.id)).toContain("thin-edges");
    expect(report.cases.map((case_) => case_.id)).toContain("semi-transparent-glow");
    expect(report.cases.map((case_) => case_.id)).toContain("disabled-example");
  });

  it("preserves enabled and qualitative flags", async () => {
    const report = await runBenchmarkSuite(SYNTHETIC_SUITE);
    const disabled = report.cases.find((case_) => case_.id === "disabled-example");
    expect(disabled).toBeDefined();
    expect(disabled?.enabled).toBe(false);
    expect(disabled?.qualitative).toBe(false);
  });

  it("marks real cases as qualitative", async () => {
    const report = await runBenchmarkSuite(REAL_SUITE);
    expect(report.cases.every((case_) => case_.qualitative)).toBe(true);
    expect(report.cases.every((case_) => case_.resolvedExpected === null)).toBe(true);
  });

  it("leaves metrics empty in phase 1", async () => {
    const report = await runBenchmarkSuite(SYNTHETIC_SUITE);
    for (const case_ of report.cases) {
      expect(case_.metrics).toEqual([]);
    }
  });

  it("does not execute the pipeline in phase 1", async () => {
    const start = Date.now();
    const report = await runBenchmarkSuite(SYNTHETIC_SUITE);
    const elapsed = Date.now() - start;
    expect(report.cases).toHaveLength(15);
    expect(elapsed).toBeLessThan(1000);
  });

  it("resolves observation paths to absolute paths", async () => {
    const report = await runBenchmarkSuite(SYNTHETIC_SUITE);
    const firstCase = report.cases[0];
    expect(firstCase.resolvedInputs.observationA).not.toContain("..");
    expect(firstCase.resolvedInputs.observationB).not.toContain("..");
  });
});
