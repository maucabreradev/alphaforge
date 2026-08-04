/**
 * @module
 *
 * Golden regression tolerance policy.
 *
 * The default tolerances below are the single source of truth for how much
 * degradation each metric may accept before a regression is reported. They are
 * baked into golden baselines at extraction time (see `extract.mjs`) and used
 * by the comparator at comparison time (see `comparator.mjs`).
 *
 * The defaults reflect the 8-bit PNG quantization noise (1/255 steps) of the
 * fixture format and small platform differences in metric evaluation. They are
 * not arbitrary calibration constants: they bound the environment noise of the
 * measurement itself, not the quality target of the algorithms.
 *
 * The warning margin is not stored per metric. By policy (ADR-021), the
 * WARNING band below the acceptance line has the same width as the effective
 * tolerance of the entry being compared.
 */

/**
 * Default per-metric tolerances.
 *
 * A tolerance is the maximum accepted absolute degradation of a score below
 * its baseline. Scores live in [0, 1], so tolerances are small fractions.
 *
 * @type {Readonly<Record<string, number>>}
 */
export const DEFAULT_TOLERANCES = Object.freeze({
  "alpha-accuracy": 0.005,
  "edge-preservation": 0.01,
  "halo-reduction": 0.01,
});

/**
 * Return the default tolerance for a metric.
 *
 * @param {string} metricName - Metric identifier as emitted by the report.
 * @returns {number} The default tolerance for the metric.
 * @throws {RangeError} When the metric has no declared tolerance policy.
 */
export function getDefaultTolerance(metricName) {
  const tolerance = DEFAULT_TOLERANCES[metricName];
  if (typeof tolerance !== "number") {
    throw new RangeError(
      `No default tolerance declared for metric "${metricName}". ` +
        "Declare one in benchmarks/regression/thresholds.mjs before extracting a baseline.",
    );
  }
  return tolerance;
}
