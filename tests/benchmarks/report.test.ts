import { describe, expect, it } from "vitest";

describe("benchmark report serialization", () => {
  it("serializes deterministically with stable key order", async () => {
    const { serializeReport } = await import(
      new URL("../../benchmarks/runners/report.mjs", import.meta.url).href
    );
    const report = {
      benchmarkVersion: "1.0.0",
      results: {
        suite: { id: "s", name: "n", version: "1.0.0" },
        cases: [{ id: "c", status: "passed", metrics: [] }],
      },
      execution: { alphaforgeVersion: "0.9.0", platform: "linux" },
    };

    const first = serializeReport(report);
    const second = serializeReport(report);
    expect(second).toBe(first);
    expect(first.endsWith("\n")).toBe(true);
    expect(first).toBe(`${JSON.stringify(report, null, 2)}\n`);
  });

  it("builds a report with separated results and execution blocks", async () => {
    const { buildReport } = await import(
      new URL("../../benchmarks/runners/report.mjs", import.meta.url).href
    );
    const suite = {
      id: "suite-a",
      name: "Suite A",
      version: "1.0.0",
      description: "Desc",
    };
    const report = buildReport(suite, [{ id: "case-1", status: "passed", metrics: [] }]);

    expect(report.benchmarkVersion).toBe("1.0.0");
    expect(report.results.suite).toEqual(suite);
    expect(report.results.cases).toEqual([{ id: "case-1", status: "passed", metrics: [] }]);

    // Execution metadata never leaks into results.
    expect(Object.keys(report.results).sort()).toEqual(["cases", "suite"]);
    expect(report.execution.alphaforgeVersion).toBe("0.9.0");
    expect(report.execution).toHaveProperty("nodeVersion");
    expect(report.execution).toHaveProperty("platform");
    expect(report.execution).toHaveProperty("arch");
  });

  it("omits an undefined suite description", async () => {
    const { buildReport } = await import(
      new URL("../../benchmarks/runners/report.mjs", import.meta.url).href
    );
    const report = buildReport({ id: "suite-a", name: "Suite A", version: "1.0.0" }, []);
    expect(report.results.suite).toEqual({ id: "suite-a", name: "Suite A", version: "1.0.0" });
  });
});
