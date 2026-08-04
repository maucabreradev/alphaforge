/**
 * Shared test helpers for golden regression tests.
 *
 * Builds plain golden baseline and benchmark report objects that mirror the
 * shapes defined in `benchmarks/regression/types.mjs` and
 * `benchmarks/runners/report.mjs`. These helpers do not import from `src/` or
 * `dist/`: the regression framework is pure and operates on plain data.
 */

export interface GoldenMetricEntry {
  score: number;
  tolerance: number;
}

export interface GoldenCase {
  id: string;
  metrics: Record<string, GoldenMetricEntry>;
}

export interface GoldenBaseline {
  version: string;
  suite: string;
  cases: GoldenCase[];
}

export interface ReportMetric {
  name: string;
  score: number;
  applicable: boolean;
}

export interface ReportCase {
  id: string;
  status: string;
  metrics: ReportMetric[];
}

export interface BenchmarkReport {
  benchmarkVersion?: string;
  results: {
    suite: { id: string; name: string; version: string };
    cases: ReportCase[];
  };
  execution?: Record<string, unknown>;
}

/**
 * Create a golden baseline with the default schema version.
 */
export function goldenBaseline(cases: GoldenCase[], suite = "test-suite"): GoldenBaseline {
  return { version: "1.0.0", suite, cases };
}

/**
 * Create a golden case entry.
 */
export function goldenCase(
  id: string,
  metrics: Record<string, GoldenMetricEntry> = {},
): GoldenCase {
  return { id, metrics };
}

/**
 * Create a golden metric entry.
 */
export function metricEntry(score: number, tolerance = 0.005): GoldenMetricEntry {
  return { score, tolerance };
}

/**
 * Create a benchmark report with the given case results.
 */
export function benchmarkReport(cases: ReportCase[], suiteId = "test-suite"): BenchmarkReport {
  return {
    results: {
      suite: { id: suiteId, name: "Test Suite", version: "1.0.0" },
      cases,
    },
  };
}

/**
 * Create a report case entry.
 */
export function reportCase(id: string, metrics: ReportMetric[], status = "passed"): ReportCase {
  return { id, status, metrics };
}

/**
 * Create a report metric entry.
 */
export function reportMetric(name: string, score: number, applicable = true): ReportMetric {
  return { name, score, applicable };
}
