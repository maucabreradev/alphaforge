import { describe, expect, it } from "vitest";
import { GoldenError } from "../../../benchmarks/regression/types.mjs";

async function loadReport() {
  return import(new URL("../../../benchmarks/regression/report.mjs", import.meta.url).href);
}

const FAILED_RESULT = {
  status: "failed",
  summary: {
    compared: 3,
    passed: 1,
    warnings: 1,
    failed: 1,
    missingCases: 1,
    missingMetrics: 1,
    unbaselined: 2,
  },
  regressions: [
    { case: "c1", metric: "alpha-accuracy", baseline: 0.99, actual: 0.95, delta: -0.04 },
  ],
  warnings: [
    { case: "c1", metric: "halo-reduction", baseline: 0.97, actual: 0.962, delta: -0.008 },
  ],
  missingCases: ["c3"],
  missingMetrics: [{ case: "c2", metric: "edge-preservation", baseline: 0.98 }],
  unbaselined: [
    { case: "c4", metric: "alpha-accuracy", actual: 0.99 },
    { case: "c4", metric: "halo-reduction", actual: 0.95 },
  ],
};

describe("golden regression comparison report", () => {
  it("serializes deterministically with stable key order", async () => {
    const { serializeComparison } = await loadReport();

    const first = serializeComparison(FAILED_RESULT);
    const second = serializeComparison(FAILED_RESULT);
    expect(second).toBe(first);
    expect(first.endsWith("\n")).toBe(true);
    expect(first).toBe(`${JSON.stringify(FAILED_RESULT, null, 2)}\n`);
  });

  it("summarizes a comparison in one line", async () => {
    const { summarizeComparison } = await loadReport();

    expect(summarizeComparison(FAILED_RESULT)).toBe(
      "Golden regression — failed. compared: 3, passed: 1, warnings: 1, failed: 1, " +
        "missing cases: 1, missing metrics: 1, unbaselined: 2.",
    );
  });

  it("renders one detail line per entry in stable order", async () => {
    const { renderComparisonDetails } = await loadReport();

    expect(renderComparisonDetails(FAILED_RESULT)).toEqual([
      "FAIL c1 alpha-accuracy baseline=0.99 actual=0.95 delta=-0.04",
      "WARN c1 halo-reduction baseline=0.97 actual=0.962 delta=-0.008",
      'FAIL case "c3" missing from the report.',
      'FAIL metric "edge-preservation" missing for case "c2" (baseline=0.98).',
      'INFO case "c4" metric "alpha-accuracy" has no baseline (actual=0.99).',
      'INFO case "c4" metric "halo-reduction" has no baseline (actual=0.95).',
    ]);
  });

  it("parses check CLI arguments", async () => {
    const { parseCheckArguments } = await import(
      new URL("../../../benchmarks/regression/check.mjs", import.meta.url).href
    );

    expect(
      parseCheckArguments(["--golden", "g.json", "--report", "r.json", "--out", "c.json"]),
    ).toEqual({ golden: "g.json", report: "r.json", out: "c.json" });
    expect(parseCheckArguments(["--golden", "g.json", "--report", "r.json"])).toEqual({
      golden: "g.json",
      report: "r.json",
      out: null,
    });
    expect(() => parseCheckArguments([])).toThrow(GoldenError);
    expect(() => parseCheckArguments(["--golden", "g.json"])).toThrow(GoldenError);
    expect(() => parseCheckArguments(["--report", "r.json"])).toThrow(GoldenError);
    expect(() => parseCheckArguments(["--unknown"])).toThrow(GoldenError);
  });
});
