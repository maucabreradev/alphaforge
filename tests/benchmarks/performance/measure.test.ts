import { execFile } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);
const REPO_ROOT = dirname(dirname(dirname(dirname(fileURLToPath(import.meta.url)))));
const GENERATOR_SCRIPT = join(REPO_ROOT, "benchmarks", "fixtures", "generators", "generate.mjs");
const MEASURE_URL = new URL("../../../benchmarks/performance/measure.mjs", import.meta.url).href;

const { measureBenchmarkSuite } = await import(MEASURE_URL);

const ENABLED_IDS = ["simple-disc", "thin-edges"];
const DISABLED_ID = "disabled-example";

let fixturesDir: string;
let suitePath: string;

async function writeSyntheticManifest(directory: string): Promise<string> {
  const cases = [
    ...ENABLED_IDS.map((id) => ({
      id,
      category: "synthetic",
      difficulty: "medium",
      enabled: true,
      description: `Synthetic fixture ${id}.`,
      inputs: {
        observationA: `./${id}-a.png`,
        observationB: `./${id}-b.png`,
        backgroundA: [1, 1, 1],
        backgroundB: [0, 0, 0],
      },
      expected: {
        alpha: `./${id}-alpha.png`,
        foreground: `./${id}-foreground.png`,
      },
    })),
    {
      id: DISABLED_ID,
      category: "synthetic",
      difficulty: "easy",
      enabled: false,
      description: "Disabled fixture.",
      inputs: {
        observationA: `./${DISABLED_ID}-a.png`,
        observationB: `./${DISABLED_ID}-b.png`,
        backgroundA: [1, 1, 1],
        backgroundB: [0, 0, 0],
      },
      expected: {
        alpha: `./${DISABLED_ID}-alpha.png`,
        foreground: `./${DISABLED_ID}-foreground.png`,
      },
    },
  ];

  const manifest = {
    id: "test-perf-suite",
    name: "Test Performance Suite",
    version: "1.0.0",
    description: "Generated for performance measurement tests.",
    cases,
  };
  const manifestPath = join(directory, "suite.json");
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf-8");
  return manifestPath;
}

describe("benchmark performance measurement", () => {
  beforeAll(async () => {
    fixturesDir = await mkdtemp(join(tmpdir(), "alphaforge-perf-"));
    await execFileAsync("node", [GENERATOR_SCRIPT, "--out", fixturesDir], { cwd: REPO_ROOT });
    suitePath = await writeSyntheticManifest(fixturesDir);
  });

  afterAll(async () => {
    await execFileAsync("rm", ["-rf", fixturesDir], { cwd: REPO_ROOT });
  });

  it("measures only enabled cases with the runner report statuses", async () => {
    const report = await measureBenchmarkSuite(suitePath);

    expect(report.performanceVersion).toBe("1.0.0");
    expect(report.suite).toBe("test-perf-suite");
    expect(report.cases.map((case_) => case_.id)).toEqual(ENABLED_IDS);
    for (const case_ of report.cases) {
      expect(case_.status).toBe("passed");
      expect(Number.isFinite(case_.durationMs)).toBe(true);
      expect(case_.durationMs).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(case_.durationMs)).toBe(true);
    }
  });

  it("reports a finite total duration and environment metadata", async () => {
    const report = await measureBenchmarkSuite(suitePath);

    expect(Number.isFinite(report.totalDurationMs)).toBe(true);
    expect(report.totalDurationMs).toBeGreaterThanOrEqual(0);
    expect(report.environment).toEqual({
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
    });
  });

  it("keeps the measured report structurally stable across runs", async () => {
    const first = await measureBenchmarkSuite(suitePath);
    const second = await measureBenchmarkSuite(suitePath);

    expect(second.performanceVersion).toBe(first.performanceVersion);
    expect(second.suite).toBe(first.suite);
    expect(second.cases.map((case_) => case_.id)).toEqual(first.cases.map((case_) => case_.id));
    expect(second.cases.map((case_) => case_.status)).toEqual(
      first.cases.map((case_) => case_.status),
    );
    expect(Object.keys(second.environment)).toEqual(Object.keys(first.environment));
  });
});
