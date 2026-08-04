import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { GOLDEN_SCHEMA_VERSION, GoldenError } from "../../../benchmarks/regression/types.mjs";

const REPO_ROOT = dirname(dirname(dirname(dirname(fileURLToPath(import.meta.url)))));
const GOLDEN_PATH = join(REPO_ROOT, "benchmarks", "golden", "synthetic-v1.json");

async function loadTypes() {
  return import(new URL("../../../benchmarks/regression/types.mjs", import.meta.url).href);
}

describe("golden baseline schema validation", () => {
  it("accepts a valid golden baseline", async () => {
    const { assertGoldenBaseline } = await loadTypes();
    const golden = {
      version: GOLDEN_SCHEMA_VERSION,
      suite: "test-suite",
      cases: [
        {
          id: "c1",
          metrics: {
            "alpha-accuracy": { score: 0.9978, tolerance: 0.005 },
            "edge-preservation": { score: 0.981, tolerance: 0.01 },
          },
        },
      ],
    };

    expect(() => assertGoldenBaseline(golden)).not.toThrow();
  });

  it("rejects a null or array golden baseline", async () => {
    const { assertGoldenBaseline } = await loadTypes();

    expect(() => assertGoldenBaseline(null)).toThrow(GoldenError);
    expect(() => assertGoldenBaseline([])).toThrow(GoldenError);
  });

  it("rejects a missing or non-string version", async () => {
    const { assertGoldenBaseline } = await loadTypes();

    expect(() => assertGoldenBaseline({ suite: "s", cases: [] })).toThrow(GoldenError);
    expect(() => assertGoldenBaseline({ version: 1, suite: "s", cases: [] })).toThrow(GoldenError);
  });

  it("rejects an unsupported schema version", async () => {
    const { assertGoldenBaseline } = await loadTypes();

    expect(() => assertGoldenBaseline({ version: "0.1.0", suite: "s", cases: [] })).toThrow(
      GoldenError,
    );
  });

  it("rejects a missing suite or non-array cases", async () => {
    const { assertGoldenBaseline } = await loadTypes();

    expect(() => assertGoldenBaseline({ version: GOLDEN_SCHEMA_VERSION, cases: [] })).toThrow(
      GoldenError,
    );
    expect(() =>
      assertGoldenBaseline({ version: GOLDEN_SCHEMA_VERSION, suite: "s", cases: {} }),
    ).toThrow(GoldenError);
  });

  it("rejects a case without an id or with malformed metrics", async () => {
    const { assertGoldenBaseline } = await loadTypes();

    expect(() =>
      assertGoldenBaseline({
        version: GOLDEN_SCHEMA_VERSION,
        suite: "s",
        cases: [{ metrics: {} }],
      }),
    ).toThrow(GoldenError);
    expect(() =>
      assertGoldenBaseline({
        version: GOLDEN_SCHEMA_VERSION,
        suite: "s",
        cases: [{ id: "c1", metrics: [] }],
      }),
    ).toThrow(GoldenError);
  });

  it("rejects non-finite or out-of-range scores", async () => {
    const { assertGoldenBaseline } = await loadTypes();

    const base = (score: unknown) => ({
      version: GOLDEN_SCHEMA_VERSION,
      suite: "s",
      cases: [{ id: "c1", metrics: { m: { score, tolerance: 0.005 } } }],
    });

    expect(() => assertGoldenBaseline(base(Number.NaN))).toThrow(GoldenError);
    expect(() => assertGoldenBaseline(base(-0.1))).toThrow(GoldenError);
    expect(() => assertGoldenBaseline(base(1.1))).toThrow(GoldenError);
    expect(() => assertGoldenBaseline(base("0.5"))).toThrow(GoldenError);
  });

  it("rejects non-positive tolerances", async () => {
    const { assertGoldenBaseline } = await loadTypes();

    const base = (tolerance: unknown) => ({
      version: GOLDEN_SCHEMA_VERSION,
      suite: "s",
      cases: [{ id: "c1", metrics: { m: { score: 0.99, tolerance } } }],
    });

    expect(() => assertGoldenBaseline(base(0))).toThrow(GoldenError);
    expect(() => assertGoldenBaseline(base(-0.01))).toThrow(GoldenError);
    expect(() => assertGoldenBaseline(base(Number.NaN))).toThrow(GoldenError);
    expect(() => assertGoldenBaseline(base("0.01"))).toThrow(GoldenError);
  });

  it("rounds scores to the golden precision", async () => {
    const { GOLDEN_SCORE_PRECISION, roundScore } = await loadTypes();

    expect(GOLDEN_SCORE_PRECISION).toBe(4);
    expect(roundScore(0.99783472837482)).toBe(0.9978);
    expect(roundScore(0.123456)).toBe(0.1235);
    expect(roundScore(1)).toBe(1);
    expect(roundScore(0)).toBe(0);
  });
});

describe("committed synthetic-v1 golden baseline", () => {
  it("is a valid golden baseline with the expected suite", async () => {
    const { assertGoldenBaseline } = await loadTypes();
    const raw = await readFile(GOLDEN_PATH, "utf-8");
    const golden = JSON.parse(raw) as {
      version: string;
      suite: string;
      cases: Array<{ id: string; metrics: Record<string, { score: number; tolerance: number }> }>;
    };

    expect(() => assertGoldenBaseline(golden)).not.toThrow();
    expect(golden.version).toBe(GOLDEN_SCHEMA_VERSION);
    expect(golden.suite).toBe("alphaforge-synthetic-benchmark-suite");
  });

  it("contains one entry per enabled synthetic case with 4-decimal scores", async () => {
    const raw = await readFile(GOLDEN_PATH, "utf-8");
    const golden = JSON.parse(raw) as {
      cases: Array<{ id: string; metrics: Record<string, { score: number; tolerance: number }> }>;
    };

    expect(golden.cases).toHaveLength(14);
    expect(golden.cases.some((case_) => case_.id === "disabled-example")).toBe(false);

    for (const case_ of golden.cases) {
      expect(Object.keys(case_.metrics).length).toBeGreaterThan(0);
      for (const entry of Object.values(case_.metrics)) {
        expect(Number.isInteger(entry.score * 10000)).toBe(true);
      }
    }
  });
});
