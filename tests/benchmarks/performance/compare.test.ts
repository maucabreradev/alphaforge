import { describe, expect, it } from "vitest";
import { classifyDuration, comparePerformance } from "../../../benchmarks/performance/compare.mjs";
import { PerformanceError } from "../../../benchmarks/performance/types.mjs";

interface MeasuredCase {
  id: string;
  status: string;
  durationMs: number;
}

interface BaselineCase {
  id: string;
  durationMs: number;
}

function measuredCase(id: string, durationMs: number, status = "passed"): MeasuredCase {
  return { id, status, durationMs };
}

function measuredReport(cases: MeasuredCase[], suite = "test-suite") {
  return {
    performanceVersion: "1.0.0",
    suite,
    cases,
    totalDurationMs: 100,
    environment: { nodeVersion: "v22.0.0", platform: "linux", arch: "x64" },
  };
}

function baselineCase(id: string, durationMs: number): BaselineCase {
  return { id, durationMs };
}

function baseline(cases: BaselineCase[], suite = "test-suite") {
  return {
    version: "1.0.0",
    suite,
    reference: { nodeVersion: "v22.0.0", platform: "linux", arch: "x64" },
    cases,
  };
}

describe("performance duration classification", () => {
  it("passes when the actual duration is within the warning factor", () => {
    expect(classifyDuration(100, 199)).toBe("pass");
    expect(classifyDuration(100, 200)).toBe("pass");
  });

  it("warns strictly above the warning factor up to the fail factor", () => {
    expect(classifyDuration(100, 201)).toBe("warning");
    expect(classifyDuration(100, 300)).toBe("warning");
  });

  it("fails strictly above the fail factor", () => {
    expect(classifyDuration(100, 301)).toBe("fail");
  });

  it("throws for non-finite or negative durations", () => {
    expect(() => classifyDuration(Number.NaN, 100)).toThrow(TypeError);
    expect(() => classifyDuration(100, Number.POSITIVE_INFINITY)).toThrow(TypeError);
    expect(() => classifyDuration(-1, 100)).toThrow(TypeError);
    expect(() => classifyDuration(100, -1)).toThrow(TypeError);
  });
});

describe("performance baseline comparison", () => {
  it("passes when every measured duration stays within the limits", () => {
    const result = comparePerformance({
      baseline: baseline([baselineCase("a", 100), baselineCase("b", 50)]),
      report: measuredReport([measuredCase("a", 120), measuredCase("b", 60)]),
    });

    expect(result.status).toBe("passed");
    expect(result.summary).toEqual({
      compared: 2,
      passed: 2,
      warnings: 0,
      failed: 0,
      missingCases: 0,
      unbaselined: 0,
    });
    expect(result.regressions).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it("reports a warning for durations in the warning band", () => {
    const result = comparePerformance({
      baseline: baseline([baselineCase("a", 100)]),
      report: measuredReport([measuredCase("a", 250)]),
    });

    expect(result.status).toBe("warning");
    expect(result.summary.warnings).toBe(1);
    expect(result.summary.passed).toBe(0);
    expect(result.warnings).toEqual([{ case: "a", baseline: 100, actual: 250, delta: 150 }]);
  });

  it("reports a regression beyond the fail factor", () => {
    const result = comparePerformance({
      baseline: baseline([baselineCase("a", 100)]),
      report: measuredReport([measuredCase("a", 500)]),
    });

    expect(result.status).toBe("failed");
    expect(result.summary.failed).toBe(1);
    expect(result.regressions).toEqual([{ case: "a", baseline: 100, actual: 500, delta: 400 }]);
  });

  it("fails when a baseline case is missing from the measured report", () => {
    const result = comparePerformance({
      baseline: baseline([baselineCase("a", 100), baselineCase("b", 50)]),
      report: measuredReport([measuredCase("a", 120)]),
    });

    expect(result.status).toBe("failed");
    expect(result.summary.missingCases).toBe(1);
    expect(result.missingCases).toEqual(["b"]);
  });

  it("treats measured cases without a baseline as informational only", () => {
    const result = comparePerformance({
      baseline: baseline([baselineCase("a", 100)]),
      report: measuredReport([measuredCase("a", 120), measuredCase("new-case", 30)]),
    });

    expect(result.status).toBe("passed");
    expect(result.summary.unbaselined).toBe(1);
    expect(result.unbaselined).toEqual([{ case: "new-case", actual: 30 }]);
  });

  it("rounds durations to whole milliseconds in entries", () => {
    const result = comparePerformance({
      baseline: baseline([baselineCase("a", 100.4)]),
      report: measuredReport([measuredCase("a", 300.6)]),
    });

    expect(result.status).toBe("warning");
    expect(result.warnings).toEqual([{ case: "a", baseline: 100, actual: 301, delta: 200 }]);
  });

  it("throws when the baseline schema is invalid", () => {
    expect(() =>
      comparePerformance({
        baseline: { version: "9.9.9", suite: "x", reference: {}, cases: [] },
        report: measuredReport([]),
      }),
    ).toThrow(PerformanceError);
  });

  it("throws when the measured report schema is invalid", () => {
    expect(() =>
      comparePerformance({
        baseline: baseline([baselineCase("a", 100)]),
        report: { suite: "x", cases: "not-an-array" },
      }),
    ).toThrow(PerformanceError);
  });
});
