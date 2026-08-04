/**
 * @module
 *
 * Benchmark metric registry.
 *
 * Defines the ordered list of metrics the runner executes for every case that
 * has ground truth. The order is fixed so reports are deterministic.
 *
 * The background estimation error metric is intentionally NOT registered. It
 * requires estimated background colors in the metric context, which the runner
 * does not yet provide. It will be activated together with refinement
 * integration in a later phase, not prematurely (see ADR-018 and
 * `benchmarks/metrics/background-estimation-error.mjs`).
 */

import { alphaAccuracyMetric } from "../metrics/alpha-accuracy.mjs";
import { edgePreservationMetric } from "../metrics/edge-preservation.mjs";
import { haloReductionMetric } from "../metrics/halo-reduction.mjs";

/**
 * The ordered metrics executed for quantitative cases.
 *
 * Each entry exposes the stable metric name and the metric function. The
 * runner invokes them in array order and keeps their result order.
 *
 * @type {ReadonlyArray<{ name: string; run: import("../metrics/types.mjs").BenchmarkMetric }>}
 */
export const BENCHMARK_METRICS = [
  { name: "alpha-accuracy", run: alphaAccuracyMetric },
  { name: "edge-preservation", run: edgePreservationMetric },
  { name: "halo-reduction", run: haloReductionMetric },
];
