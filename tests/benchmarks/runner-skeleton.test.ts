import { describe, expect, it } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const RUNNER_URL = new URL("../../benchmarks/runners/run.mjs", import.meta.url).href;
const SYNTHETIC_SUITE = join(REPO_ROOT, "benchmarks", "datasets", "synthetic.json");

const { parseRunnerArguments, summarizeReport } = await import(RUNNER_URL);

describe("runner CLI argument parsing", () => {
  it("requires a --suite flag", () => {
    expect(() => parseRunnerArguments([])).toThrow("Missing required --suite flag");
  });

  it("parses a suite path", () => {
    expect(parseRunnerArguments(["--suite", SYNTHETIC_SUITE])).toEqual({
      suite: SYNTHETIC_SUITE,
      out: null,
    });
  });

  it("parses an output path", () => {
    expect(parseRunnerArguments(["--suite", SYNTHETIC_SUITE, "--out", "/tmp/report.json"])).toEqual(
      { suite: SYNTHETIC_SUITE, out: "/tmp/report.json" },
    );
  });

  it("rejects an unknown argument", () => {
    expect(() => parseRunnerArguments(["--bogus"])).toThrow("Unknown argument");
  });

  it("rejects a missing --suite value", () => {
    expect(() => parseRunnerArguments(["--suite"])).toThrow("requires a manifest path");
  });
});

describe("runner report summary", () => {
  it("counts cases by status", () => {
    const report = {
      results: {
        cases: [
          { id: "a", status: "passed" },
          { id: "b", status: "passed" },
          { id: "c", status: "disabled" },
          { id: "d", status: "failed" },
        ],
      },
    };
    expect(summarizeReport(report)).toBe("Cases — disabled: 1, failed: 1, passed: 2.");
  });
});
