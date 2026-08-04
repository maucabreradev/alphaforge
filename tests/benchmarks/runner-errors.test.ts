import { execFile } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import sharp from "sharp";

const execFileAsync = promisify(execFile);
const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const GENERATOR_SCRIPT = join(REPO_ROOT, "benchmarks", "fixtures", "generators", "generate.mjs");
const RUNNER_URL = new URL("../../benchmarks/runners/run.mjs", import.meta.url).href;
const REPORT_URL = new URL("../../benchmarks/runners/report.mjs", import.meta.url).href;

const { runBenchmarkSuite, BenchmarkManifestError } = await import(RUNNER_URL);
const { serializeReport } = await import(REPORT_URL);

let fixturesDir: string;

async function writeManifest(directory: string, cases: unknown[]): Promise<string> {
  const manifest = {
    id: "test-error-suite",
    name: "Test Error Suite",
    version: "1.0.0",
    description: "Generated for runner error tests.",
    cases,
  };
  const manifestPath = join(directory, "suite.json");
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf-8");
  return manifestPath;
}

function baseCase(id: string, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id,
    category: "synthetic",
    difficulty: "easy",
    enabled: true,
    description: "Error-path fixture.",
    inputs: {
      observationA: "./simple-disc-a.png",
      observationB: "./simple-disc-b.png",
      backgroundA: [1, 1, 1],
      backgroundB: [0, 0, 0],
    },
    ...overrides,
  };
}

describe("benchmark runner error handling", () => {
  beforeAll(async () => {
    fixturesDir = await mkdtemp(join(tmpdir(), "alphaforge-runner-errors-"));
    await execFileAsync("node", [GENERATOR_SCRIPT, "--out", fixturesDir], { cwd: REPO_ROOT });
  });

  afterAll(async () => {
    await execFileAsync("rm", ["-rf", fixturesDir], { cwd: REPO_ROOT });
  });

  it("fails a case when an observation is missing", async () => {
    const suitePath = await writeManifest(fixturesDir, [
      baseCase("missing-observation", {
        inputs: {
          observationA: "./nope-a.png",
          observationB: "./simple-disc-b.png",
          backgroundA: [1, 1, 1],
          backgroundB: [0, 0, 0],
        },
        expected: {
          alpha: "./simple-disc-alpha.png",
          foreground: "./simple-disc-foreground.png",
        },
      }),
      baseCase("healthy", {
        expected: {
          alpha: "./simple-disc-alpha.png",
          foreground: "./simple-disc-foreground.png",
        },
      }),
    ]);

    const report = await runBenchmarkSuite(suitePath);
    const missing = report.results.cases.find((case_) => case_.id === "missing-observation");
    const healthy = report.results.cases.find((case_) => case_.id === "healthy");

    expect(missing.status).toBe("failed");
    expect(missing.errors[0].code).toBe("observation-not-found");
    expect(missing.errors[0].message).toContain("nope-a.png");
    expect(missing.errors[0].path).toBe("nope-a.png");

    expect(healthy.status).toBe("passed");

    const serialized = serializeReport(report);
    expect(serialized).not.toContain(fixturesDir);
    expect(serialized).not.toContain(REPO_ROOT);
  });

  it("fails a case when expected ground truth is missing", async () => {
    const suitePath = await writeManifest(fixturesDir, [
      baseCase("missing-expected", {
        expected: {
          alpha: "./nope-alpha.png",
          foreground: "./simple-disc-foreground.png",
        },
      }),
    ]);

    const report = await runBenchmarkSuite(suitePath);
    const case_ = report.results.cases[0];
    expect(case_.status).toBe("failed");
    expect(case_.errors[0].code).toBe("expected-not-found");
    expect(case_.errors[0].message).toContain("Expected alpha not found");
    expect(case_.errors[0].message).not.toContain(fixturesDir);
  });

  it("fails a case when a metric rejects the ground truth", async () => {
    const small = Buffer.from(new Uint8Array(4 * 4 * 4));
    await sharp(small, { raw: { width: 4, height: 4, channels: 4 } })
      .png()
      .toFile(join(fixturesDir, "small.png"));

    const suitePath = await writeManifest(fixturesDir, [
      baseCase("metric-error", {
        expected: {
          alpha: "./small.png",
          foreground: "./small.png",
        },
      }),
    ]);

    const report = await runBenchmarkSuite(suitePath);
    const case_ = report.results.cases[0];
    expect(case_.status).toBe("failed");
    expect(case_.errors[0].code).toBe("metric-error");
    expect(case_.errors[0].message).toContain("alpha-accuracy");
    expect(case_.errors[0].message).not.toContain(fixturesDir);
  });

  it("fails a case with an invalid pipeline configuration", async () => {
    const suitePath = await writeManifest(fixturesDir, [
      baseCase("bad-pipeline", {
        pipeline: {
          sharpen: {},
        },
      }),
    ]);

    const report = await runBenchmarkSuite(suitePath);
    const case_ = report.results.cases[0];
    expect(case_.status).toBe("failed");
    expect(case_.errors[0].code).toBe("invalid-pipeline-config");
    expect(case_.errors[0].message).toContain("sharpen");
  });

  it("rejects a malformed manifest at the suite level", async () => {
    const manifestPath = join(fixturesDir, "malformed.json");
    await writeFile(manifestPath, '{"id": "broken"}\n', "utf-8");
    await expect(runBenchmarkSuite(manifestPath)).rejects.toThrow(BenchmarkManifestError);
  });

  it("continues after a failed case so the suite stays complete", async () => {
    const suitePath = await writeManifest(fixturesDir, [
      baseCase("missing-observation", {
        inputs: {
          observationA: "./nope-a.png",
          observationB: "./simple-disc-b.png",
          backgroundA: [1, 1, 1],
          backgroundB: [0, 0, 0],
        },
        expected: {
          alpha: "./simple-disc-alpha.png",
          foreground: "./simple-disc-foreground.png",
        },
      }),
      baseCase("healthy", {
        expected: {
          alpha: "./simple-disc-alpha.png",
          foreground: "./simple-disc-foreground.png",
        },
      }),
    ]);

    const report = await runBenchmarkSuite(suitePath);
    expect(report.results.cases).toHaveLength(2);
    const statuses = report.results.cases.map((case_) => case_.status).sort();
    expect(statuses).toEqual(["failed", "passed"]);
  });
});
