import { describe, expect, it } from "vitest";
import { extractPerformanceBaseline } from "../../../benchmarks/performance/baseline.mjs";
import { PerformanceError } from "../../../benchmarks/performance/types.mjs";

function measuredCase(id: string, status: string, durationMs: number) {
  return { id, status, durationMs };
}

function measuredReport(cases: ReturnType<typeof measuredCase>[], suite = "test-suite") {
  return {
    performanceVersion: "1.0.0",
    suite,
    cases,
    totalDurationMs: 1000,
    environment: { nodeVersion: "v22.0.0", platform: "linux", arch: "x64" },
  };
}

describe("performance baseline extraction", () => {
  it("extracts only passed cases in report order", () => {
    const golden = extractPerformanceBaseline(
      measuredReport([
        measuredCase("a", "passed", 42.4),
        measuredCase("b", "failed", 500),
        measuredCase("c", "qualitative", 10),
        measuredCase("d", "disabled", 0),
        measuredCase("e", "passed", 7.6),
      ]),
    );

    expect(golden.version).toBe("1.0.0");
    expect(golden.suite).toBe("test-suite");
    expect(golden.cases).toEqual([
      { id: "a", durationMs: 42 },
      { id: "e", durationMs: 8 },
    ]);
  });

  it("records the reference environment of the official baseline", () => {
    const golden = extractPerformanceBaseline(measuredReport([measuredCase("a", "passed", 42)]));

    expect(golden.reference).toEqual({
      nodeVersion: "v22.0.0",
      platform: "linux",
      arch: "x64",
    });
  });

  it("rounds durations to whole milliseconds", () => {
    const golden = extractPerformanceBaseline(measuredReport([measuredCase("a", "passed", 41.5)]));

    expect(golden.cases[0].durationMs).toBe(42);
  });

  it("produces an empty cases list when nothing passed", () => {
    const golden = extractPerformanceBaseline(measuredReport([measuredCase("a", "failed", 500)]));

    expect(golden.cases).toEqual([]);
  });

  it("throws when the measured report is malformed", () => {
    expect(() => extractPerformanceBaseline({ suite: "test-suite", cases: [{ id: "a" }] })).toThrow(
      PerformanceError,
    );
    expect(() =>
      extractPerformanceBaseline(measuredReport([measuredCase("a", "passed", -1)])),
    ).toThrow(PerformanceError);
    expect(() => extractPerformanceBaseline(null)).toThrow(PerformanceError);
  });
});
