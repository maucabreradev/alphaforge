import { describe, expect, it } from "vitest";
import { GoldenError } from "../../../benchmarks/regression/types.mjs";
import {
  benchmarkReport,
  goldenBaseline,
  goldenCase,
  metricEntry,
  reportCase,
  reportMetric,
} from "./helpers";

async function loadComparator() {
  return import(new URL("../../../benchmarks/regression/comparator.mjs", import.meta.url).href);
}

describe("golden regression comparator", () => {
  it("passes when the actual score exceeds the baseline", async () => {
    const { compareReportToGolden } = await loadComparator();
    const golden = goldenBaseline([goldenCase("c1", { alphaAccuracy: metricEntry(0.99) })]);
    const report = benchmarkReport([reportCase("c1", [reportMetric("alphaAccuracy", 0.991)])]);

    const result = compareReportToGolden({ golden, report });
    expect(result.status).toBe("passed");
    expect(result.summary).toMatchObject({ compared: 1, passed: 1, warnings: 0, failed: 0 });
    expect(result.regressions).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it("passes when the actual score is within tolerance", async () => {
    const { compareReportToGolden } = await loadComparator();
    const golden = goldenBaseline([goldenCase("c1", { alphaAccuracy: metricEntry(0.99) })]);
    const report = benchmarkReport([reportCase("c1", [reportMetric("alphaAccuracy", 0.987)])]);

    const result = compareReportToGolden({ golden, report });
    expect(result.status).toBe("passed");
    expect(result.summary.passed).toBe(1);
  });

  it("passes exactly at the acceptance boundary", async () => {
    const { compareReportToGolden } = await loadComparator();
    const golden = goldenBaseline([goldenCase("c1", { alphaAccuracy: metricEntry(0.99) })]);
    const report = benchmarkReport([reportCase("c1", [reportMetric("alphaAccuracy", 0.985)])]);

    const result = compareReportToGolden({ golden, report });
    expect(result.status).toBe("passed");
  });

  it("fails when the actual score is a real regression", async () => {
    const { compareReportToGolden } = await loadComparator();
    const golden = goldenBaseline([goldenCase("c1", { alphaAccuracy: metricEntry(0.99) })]);
    const report = benchmarkReport([reportCase("c1", [reportMetric("alphaAccuracy", 0.95)])]);

    const result = compareReportToGolden({ golden, report });
    expect(result.status).toBe("failed");
    expect(result.regressions).toEqual([
      { case: "c1", metric: "alphaAccuracy", baseline: 0.99, actual: 0.95, delta: -0.04 },
    ]);
  });

  it("reports small degradation as a warning without failing", async () => {
    const { compareReportToGolden } = await loadComparator();
    const golden = goldenBaseline([goldenCase("c1", { alphaAccuracy: metricEntry(0.99) })]);
    const report = benchmarkReport([reportCase("c1", [reportMetric("alphaAccuracy", 0.982)])]);

    const result = compareReportToGolden({ golden, report });
    expect(result.status).toBe("warning");
    expect(result.regressions).toEqual([]);
    expect(result.warnings).toEqual([
      { case: "c1", metric: "alphaAccuracy", baseline: 0.99, actual: 0.982, delta: -0.008 },
    ]);
  });

  it("warns exactly at the warning floor boundary", async () => {
    const { compareReportToGolden } = await loadComparator();
    const golden = goldenBaseline([goldenCase("c1", { alphaAccuracy: metricEntry(0.99) })]);
    const report = benchmarkReport([reportCase("c1", [reportMetric("alphaAccuracy", 0.98)])]);

    const result = compareReportToGolden({ golden, report });
    expect(result.status).toBe("warning");
    expect(result.warnings).toHaveLength(1);
  });

  it("fails below the warning floor", async () => {
    const { compareReportToGolden } = await loadComparator();
    const golden = goldenBaseline([goldenCase("c1", { alphaAccuracy: metricEntry(0.99) })]);
    const report = benchmarkReport([reportCase("c1", [reportMetric("alphaAccuracy", 0.979)])]);

    const result = compareReportToGolden({ golden, report });
    expect(result.status).toBe("failed");
    expect(result.regressions).toHaveLength(1);
  });

  it("fails when a golden metric is missing from a present case", async () => {
    const { compareReportToGolden } = await loadComparator();
    const golden = goldenBaseline([
      goldenCase("c1", {
        alphaAccuracy: metricEntry(0.99),
        edgePreservation: metricEntry(0.98, 0.01),
      }),
    ]);
    const report = benchmarkReport([reportCase("c1", [reportMetric("alphaAccuracy", 0.991)])]);

    const result = compareReportToGolden({ golden, report });
    expect(result.status).toBe("failed");
    expect(result.missingMetrics).toEqual([
      { case: "c1", metric: "edgePreservation", baseline: 0.98 },
    ]);
    expect(result.summary.missingMetrics).toBe(1);
  });

  it("fails when a golden case is missing from the report", async () => {
    const { compareReportToGolden } = await loadComparator();
    const golden = goldenBaseline([
      goldenCase("c1", { alphaAccuracy: metricEntry(0.99) }),
      goldenCase("c2", { alphaAccuracy: metricEntry(0.99) }),
    ]);
    const report = benchmarkReport([reportCase("c1", [reportMetric("alphaAccuracy", 0.991)])]);

    const result = compareReportToGolden({ golden, report });
    expect(result.status).toBe("failed");
    expect(result.missingCases).toEqual(["c2"]);
  });

  it("fails when a golden case failed execution in the report", async () => {
    const { compareReportToGolden } = await loadComparator();
    const golden = goldenBaseline([goldenCase("c1", { alphaAccuracy: metricEntry(0.99) })]);
    const report = benchmarkReport([reportCase("c1", [], "failed")]);

    const result = compareReportToGolden({ golden, report });
    expect(result.status).toBe("failed");
    expect(result.missingMetrics).toHaveLength(1);
  });

  it("marks report entries without a baseline as unbaselined only", async () => {
    const { compareReportToGolden } = await loadComparator();
    const golden = goldenBaseline([goldenCase("c1", { alphaAccuracy: metricEntry(0.99) })]);
    const report = benchmarkReport([
      reportCase("c1", [reportMetric("alphaAccuracy", 0.991), reportMetric("haloReduction", 0.9)]),
      reportCase("c2", [reportMetric("alphaAccuracy", 0.95)]),
    ]);

    const result = compareReportToGolden({ golden, report });
    expect(result.status).toBe("passed");
    expect(result.unbaselined).toEqual([
      { case: "c1", metric: "haloReduction", actual: 0.9 },
      { case: "c2", metric: "alphaAccuracy", actual: 0.95 },
    ]);
    expect(result.summary.unbaselined).toBe(2);
  });

  it("ignores non-applicable metrics", async () => {
    const { compareReportToGolden } = await loadComparator();
    const golden = goldenBaseline([goldenCase("c1", { alphaAccuracy: metricEntry(0.99) })]);
    const report = benchmarkReport([
      reportCase("c1", [
        reportMetric("alphaAccuracy", 0.991),
        reportMetric("edgePreservation", 0.001, false),
      ]),
    ]);

    const result = compareReportToGolden({ golden, report });
    expect(result.status).toBe("passed");
    expect(result.summary.compared).toBe(1);
    expect(result.unbaselined).toEqual([]);
  });

  it("computes rounded delta entries", async () => {
    const { compareReportToGolden } = await loadComparator();
    const golden = goldenBaseline([goldenCase("c1", { alphaAccuracy: metricEntry(0.9996) })]);
    const report = benchmarkReport([reportCase("c1", [reportMetric("alphaAccuracy", 0.945)])]);

    const result = compareReportToGolden({ golden, report });
    expect(result.regressions[0].delta).toBe(-0.0546);
  });

  it("produces deterministic output for identical inputs", async () => {
    const { compareReportToGolden } = await loadComparator();
    const golden = goldenBaseline([
      goldenCase("c1", { alphaAccuracy: metricEntry(0.99) }),
      goldenCase("c2", { alphaAccuracy: metricEntry(0.98) }),
    ]);
    const report = benchmarkReport([
      reportCase("c1", [reportMetric("alphaAccuracy", 0.982)]),
      reportCase("c2", [reportMetric("alphaAccuracy", 0.99)]),
    ]);

    const first = compareReportToGolden({ golden, report });
    const second = compareReportToGolden({ golden, report });
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  });

  it("throws a typed error for a malformed golden baseline", async () => {
    const { compareReportToGolden } = await loadComparator();
    const report = benchmarkReport([reportCase("c1", [reportMetric("alphaAccuracy", 0.99)])]);

    expect(() => compareReportToGolden({ golden: null, report })).toThrow(GoldenError);
    expect(() => compareReportToGolden({ golden: { version: "9.9.9" }, report })).toThrow(
      GoldenError,
    );
  });

  it("throws a typed error for a malformed report", async () => {
    const { compareReportToGolden } = await loadComparator();
    const golden = goldenBaseline([goldenCase("c1", { alphaAccuracy: metricEntry(0.99) })]);

    expect(() => compareReportToGolden({ golden, report: {} })).toThrow(GoldenError);
    expect(() =>
      compareReportToGolden({
        golden,
        report: benchmarkReport([reportCase("c1", [{ name: "m", score: "high" }])]),
      }),
    ).toThrow(GoldenError);
  });

  it("classifies scores with explicit thresholds", async () => {
    const { classifyScore } = await loadComparator();

    expect(classifyScore(0.99, 0.991, 0.005)).toBe("pass");
    expect(classifyScore(0.99, 0.985, 0.005)).toBe("pass");
    expect(classifyScore(0.99, 0.982, 0.005)).toBe("warning");
    expect(classifyScore(0.99, 0.98, 0.005)).toBe("warning");
    expect(classifyScore(0.99, 0.979, 0.005)).toBe("fail");
    expect(classifyScore(0.99, 0.95, 0.005)).toBe("fail");
  });

  it("rejects invalid classifyScore inputs", async () => {
    const { classifyScore } = await loadComparator();

    expect(() => classifyScore(Number.NaN, 0.5, 0.01)).toThrow(TypeError);
    expect(() => classifyScore(0.5, Number.POSITIVE_INFINITY, 0.01)).toThrow(TypeError);
    expect(() => classifyScore(0.5, 0.5, 0)).toThrow(TypeError);
    expect(() => classifyScore(0.5, 0.5, -0.01)).toThrow(TypeError);
  });
});
