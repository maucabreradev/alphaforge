import { execFile } from "node:child_process";
import { mkdtemp, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);
const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const GENERATOR_SCRIPT = join(REPO_ROOT, "benchmarks", "fixtures", "generators", "generate.mjs");
const RUNNER_URL = new URL("../../benchmarks/runners/run.mjs", import.meta.url).href;
const REPORT_URL = new URL("../../benchmarks/runners/report.mjs", import.meta.url).href;

const { runBenchmarkSuite } = await import(RUNNER_URL);
const { serializeReport } = await import(REPORT_URL);

const FIXTURE_IDS = [
  "color-spill-001",
  "colored-bg-001",
  "feathered-disc-001",
  "jagged-silhouette-001",
  "linear-gradient-001",
  "low-opacity-001",
  "near-black-bg-001",
  "noise-detail-001",
  "polygon-001",
  "rectangle-001",
  "semi-transparent-glow",
  "simple-disc",
  "thin-edges",
  "thin-ring-001",
];

const DISABLED_ID = "disabled-example";

let fixturesDir: string;
let suitePath: string;

async function writeSyntheticManifest(directory: string): Promise<string> {
  const cases = [
    ...FIXTURE_IDS.map((id) => ({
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
    id: "test-synthetic-suite",
    name: "Test Synthetic Suite",
    version: "1.0.0",
    description: "Generated for runner execution tests.",
    cases,
  };
  const manifestPath = join(directory, "suite.json");
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf-8");
  return manifestPath;
}

describe("benchmark runner execution", () => {
  beforeAll(async () => {
    fixturesDir = await mkdtemp(join(tmpdir(), "alphaforge-runner-"));
    await execFileAsync("node", [GENERATOR_SCRIPT, "--out", fixturesDir], { cwd: REPO_ROOT });
    suitePath = await writeSyntheticManifest(fixturesDir);
  });

  afterAll(async () => {
    await execFileAsync("rm", ["-rf", fixturesDir], { cwd: REPO_ROOT });
  });

  it("generates the expected fixture asset set", async () => {
    const files = await readdir(fixturesDir);
    expect(files.filter((name) => name.endsWith(".png"))).toHaveLength(60);
  });

  it("produces byte-identical reports across repeated runs", async () => {
    const first = serializeReport(await runBenchmarkSuite(suitePath));
    const second = serializeReport(await runBenchmarkSuite(suitePath));
    expect(second).toBe(first);
  });

  it("executes every enabled case and reports a score triple", async () => {
    const report = await runBenchmarkSuite(suitePath);
    const passed = report.results.cases.filter((case_) => case_.status === "passed");

    expect(passed).toHaveLength(FIXTURE_IDS.length);
    for (const case_ of passed) {
      expect(case_.metrics.map((metric) => metric.name)).toEqual([
        "alpha-accuracy",
        "edge-preservation",
        "halo-reduction",
      ]);
      for (const metric of case_.metrics) {
        expect(metric.score).toBeGreaterThanOrEqual(0);
        expect(metric.score).toBeLessThanOrEqual(1);
        expect(metric.applicable).toBe(true);
        expect(Object.keys(metric.raw).length).toBeGreaterThan(0);
      }
    }
  });

  it("marks disabled cases without executing them", async () => {
    const report = await runBenchmarkSuite(suitePath);
    const disabled = report.results.cases.find((case_) => case_.id === DISABLED_ID);
    expect(disabled).toBeDefined();
    expect(disabled?.status).toBe("disabled");
    expect(disabled?.metrics).toEqual([]);
    expect(disabled?.errors).toBeUndefined();
  });

  it("reports per-case durations through the optional timing hook", async () => {
    const timings = new Map();
    await runBenchmarkSuite(suitePath, {
      onCaseResult: (caseId, durationMs) => timings.set(caseId, durationMs),
    });

    expect(timings.size).toBe(FIXTURE_IDS.length);
    for (const caseId of FIXTURE_IDS) {
      expect(timings.has(caseId)).toBe(true);
      const durationMs = timings.get(caseId);
      expect(Number.isFinite(durationMs)).toBe(true);
      expect(durationMs).toBeGreaterThanOrEqual(0);
    }
    expect(timings.has(DISABLED_ID)).toBe(false);
  });

  it("keeps the report byte-identical when the timing hook is provided", async () => {
    const plain = serializeReport(await runBenchmarkSuite(suitePath));
    const observed = serializeReport(
      await runBenchmarkSuite(suitePath, {
        onCaseResult: () => {},
      }),
    );
    expect(observed).toBe(plain);
  });

  it("reports alpha accuracy close to perfect for clean fixtures", async () => {
    const report = await runBenchmarkSuite(suitePath);
    const simpleDisc = report.results.cases.find((case_) => case_.id === "simple-disc");
    const alphaScore = simpleDisc.metrics.find((metric) => metric.name === "alpha-accuracy").score;
    expect(alphaScore).toBeGreaterThan(0.99);
  });

  it("decodes ground truth into the metric contract shapes", async () => {
    const report = await runBenchmarkSuite(suitePath);
    const simpleDisc = report.results.cases.find((case_) => case_.id === "simple-disc");
    const raw = simpleDisc.metrics.find((metric) => metric.name === "alpha-accuracy").raw;
    expect(raw.pixelCount).toBe(256 * 256);
  });

  it("keeps results independent of the execution metadata block", async () => {
    const report = await runBenchmarkSuite(suitePath);
    expect(report.results).not.toHaveProperty("nodeVersion");
    expect(report.results).not.toHaveProperty("platform");
    expect(report.results).not.toHaveProperty("alphaforgeVersion");
    expect(report.execution).toHaveProperty("nodeVersion");
    expect(report.execution).toHaveProperty("platform");
    expect(report.execution).toHaveProperty("alphaforgeVersion");
  });

  it("never emits absolute paths in the report", async () => {
    const report = await runBenchmarkSuite(suitePath);
    const serialized = serializeReport(report);
    expect(serialized).not.toContain(fixturesDir);
    expect(serialized).not.toContain(REPO_ROOT);
  });

  it("reports stable suite metadata in the results block", async () => {
    const report = await runBenchmarkSuite(suitePath);
    expect(report.benchmarkVersion).toBe("1.0.0");
    expect(report.results.suite).toEqual({
      id: "test-synthetic-suite",
      name: "Test Synthetic Suite",
      version: "1.0.0",
      description: "Generated for runner execution tests.",
    });
  });

  it("handles partial ground truth with not-applicable metrics", async () => {
    const manifest = {
      id: "test-partial-suite",
      name: "Partial Ground Truth Suite",
      version: "1.0.0",
      cases: [
        {
          id: "partial-expected",
          category: "synthetic",
          difficulty: "easy",
          enabled: true,
          description: "Expected foreground only.",
          inputs: {
            observationA: "./simple-disc-a.png",
            observationB: "./simple-disc-b.png",
            backgroundA: [1, 1, 1],
            backgroundB: [0, 0, 0],
          },
          expected: {
            foreground: "./simple-disc-foreground.png",
          },
        },
      ],
    };
    const partialSuitePath = join(fixturesDir, "partial-suite.json");
    await writeFile(partialSuitePath, `${JSON.stringify(manifest, null, 2)}\n`, "utf-8");

    const report = await runBenchmarkSuite(partialSuitePath);
    const case_ = report.results.cases[0];
    expect(case_.status).toBe("passed");
    expect(case_.metrics.map((metric) => metric.name)).toEqual([
      "alpha-accuracy",
      "edge-preservation",
      "halo-reduction",
    ]);
    for (const metric of case_.metrics) {
      expect(metric.applicable).toBe(false);
      expect(metric.score).toBe(0);
    }
  });

  it("runs the pipeline within a bounded time budget", async () => {
    const start = Date.now();
    await runBenchmarkSuite(suitePath);
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(30000);
  });
});
