import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GoldenError } from "../../../benchmarks/regression/types.mjs";
import { benchmarkReport, reportCase, reportMetric } from "./helpers";

async function loadExtractor() {
  return import(new URL("../../../benchmarks/regression/extract.mjs", import.meta.url).href);
}

describe("golden baseline extraction", () => {
  it("extracts passed cases with rounded scores and default tolerances", async () => {
    const { extractGoldenBaseline } = await loadExtractor();
    const report = benchmarkReport(
      [
        reportCase("c1", [
          reportMetric("alpha-accuracy", 0.99783472837482),
          reportMetric("edge-preservation", 0.9812),
        ]),
        reportCase("c2", [reportMetric("alpha-accuracy", 0.5)]),
        reportCase("c3", [reportMetric("alpha-accuracy", 0.99)]),
      ],
      "alphaforge-synthetic-benchmark-suite",
    );

    const golden = extractGoldenBaseline(report);
    expect(golden).toEqual({
      version: "1.0.0",
      suite: "alphaforge-synthetic-benchmark-suite",
      cases: [
        {
          id: "c1",
          metrics: {
            "alpha-accuracy": { score: 0.9978, tolerance: 0.005 },
            "edge-preservation": { score: 0.9812, tolerance: 0.01 },
          },
        },
        {
          id: "c2",
          metrics: {
            "alpha-accuracy": { score: 0.5, tolerance: 0.005 },
          },
        },
        {
          id: "c3",
          metrics: {
            "alpha-accuracy": { score: 0.99, tolerance: 0.005 },
          },
        },
      ],
    });
  });

  it("skips non-applicable metrics", async () => {
    const { extractGoldenBaseline } = await loadExtractor();
    const report = benchmarkReport([
      reportCase("c1", [
        reportMetric("alpha-accuracy", 0.99),
        reportMetric("background-estimation-error", 0, false),
      ]),
    ]);

    const golden = extractGoldenBaseline(report);
    expect(Object.keys(golden.cases[0].metrics)).toEqual(["alpha-accuracy"]);
  });

  it("skips disabled, qualitative, and failed cases", async () => {
    const { extractGoldenBaseline } = await loadExtractor();
    const report = benchmarkReport([
      reportCase("c1", [reportMetric("alpha-accuracy", 0.99)]),
      reportCase("c2", [], "disabled"),
      reportCase("c3", [], "qualitative"),
      reportCase("c4", [], "failed"),
    ]);

    const golden = extractGoldenBaseline(report);
    expect(golden.cases.map((case_) => case_.id)).toEqual(["c1"]);
  });

  it("omits cases without any applicable metrics", async () => {
    const { extractGoldenBaseline } = await loadExtractor();
    const report = benchmarkReport([reportCase("c1", [reportMetric("alpha-accuracy", 0, false)])]);

    const golden = extractGoldenBaseline(report);
    expect(golden.cases).toEqual([]);
  });

  it("throws a typed error for malformed reports", async () => {
    const { extractGoldenBaseline } = await loadExtractor();

    expect(() => extractGoldenBaseline(null)).toThrow(GoldenError);
    expect(() => extractGoldenBaseline({})).toThrow(GoldenError);
    expect(() => extractGoldenBaseline({ results: { cases: [] } })).toThrow(GoldenError);
    expect(() => extractGoldenBaseline({ results: { suite: { id: "s" }, cases: [{}] } })).toThrow(
      GoldenError,
    );
    expect(() =>
      extractGoldenBaseline({
        results: { suite: { id: "s" }, cases: [{ id: "c1", status: "passed", metrics: [{}] }] },
      }),
    ).toThrow(GoldenError);
  });

  it("throws a typed error for metrics without a declared tolerance policy", async () => {
    const { extractGoldenBaseline } = await loadExtractor();
    const report = benchmarkReport([reportCase("c1", [reportMetric("unknown-metric", 0.99)])]);

    expect(() => extractGoldenBaseline(report)).toThrow(RangeError);
  });

  it("serializes deterministically with a trailing newline", async () => {
    const { extractGoldenBaseline, serializeGoldenBaseline } = await loadExtractor();
    const golden = extractGoldenBaseline(
      benchmarkReport([reportCase("c1", [reportMetric("alpha-accuracy", 0.99)])]),
    );

    const first = serializeGoldenBaseline(golden);
    const second = serializeGoldenBaseline(golden);
    expect(second).toBe(first);
    expect(first.endsWith("\n")).toBe(true);
  });

  it("writes and reads back a golden baseline file", async () => {
    const { extractGoldenBaseline, writeGoldenBaselineFile } = await loadExtractor();
    const golden = extractGoldenBaseline(
      benchmarkReport([reportCase("c1", [reportMetric("alpha-accuracy", 0.99)])]),
    );

    const dir = await mkdtemp(join(tmpdir(), "alphaforge-golden-"));
    try {
      const path = join(dir, "nested", "golden.json");
      const written = await writeGoldenBaselineFile(golden, path);
      expect(written).toBe(path);

      const raw = await readFile(path, "utf-8");
      expect(JSON.parse(raw)).toEqual(golden);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("parses CLI arguments", async () => {
    const { parseExtractArguments } = await loadExtractor();

    expect(parseExtractArguments(["--report", "r.json", "--out", "g.json"])).toEqual({
      report: "r.json",
      out: "g.json",
    });
    expect(() => parseExtractArguments([])).toThrow(GoldenError);
    expect(() => parseExtractArguments(["--report", "r.json"])).toThrow(GoldenError);
    expect(() => parseExtractArguments(["--out", "g.json"])).toThrow(GoldenError);
    expect(() => parseExtractArguments(["--unknown"])).toThrow(GoldenError);
  });
});
