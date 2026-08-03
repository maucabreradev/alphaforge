/**
 * Background analysis strategy supported by the Refinement layer.
 *
 * Phase 8.7.2 supports only the deterministic border-mean strategy.
 */
export type BackgroundAnalysisStrategy = "border-mean";

/**
 * Options for analyzeBackground().
 */
export interface BackgroundAnalysisOptions {
  /**
   * Width of the border strip to sample, in pixels.
   *
   * Defaults to the Refinement default background analysis border width.
   *
   * Refinement owns this default independently of the Validation layer default;
   * the two modules intentionally do not share a single border-width constant.
   */
  readonly borderWidth?: number;

  /**
   * Analysis strategy.
   *
   * Phase 8.7.2 supports "border-mean" only.
   */
  readonly strategy?: BackgroundAnalysisStrategy;
}

/**
 * Result of analyzing an image border to estimate the background color.
 */
export interface BackgroundAnalysisResult {
  /** Estimated linear RGB background color in [0, 1]. */
  readonly background: readonly [number, number, number];

  /** Strategy used to produce the estimate. */
  readonly strategy: BackgroundAnalysisStrategy;

  /** Per-channel population variance in linear RGB. */
  readonly variance: readonly [number, number, number];

  /** Per-channel range (max - min) in linear RGB. */
  readonly range: readonly [number, number, number];

  /** Reliability score in [0, 1]. */
  readonly confidence: number;

  /** Number of pixels sampled. */
  readonly sampleCount: number;

  /** True when the estimate satisfies the reliability criteria. */
  readonly isReliable: boolean;

  /** Human-readable diagnostic concerns. */
  readonly concerns: readonly string[];
}
