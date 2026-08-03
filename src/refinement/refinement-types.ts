/**
 * Background analysis strategy supported by the Refinement layer.
 *
 * Phase 8.7.4 adds "border-median" and "histogram-peak" to the original
 * "border-mean" strategy. All strategies are deterministic and operate in
 * linear RGB space.
 */
export type BackgroundAnalysisStrategy = "border-mean" | "border-median" | "histogram-peak";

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
   * Defaults to "border-mean". "border-median" is more robust to a small
   * number of foreground pixels contaminating the border. "histogram-peak"
   * selects the dominant color peak from the border samples.
   */
  readonly strategy?: BackgroundAnalysisStrategy;

  /**
   * Number of histogram bins per color channel.
   *
   * Only used when {@link strategy} is "histogram-peak". Defaults to 32.
   * Larger values increase color resolution but require more memory and can
   * produce sparse peaks on small borders.
   */
  readonly histogramBins?: number;

  /**
   * Optional alpha mask used to exclude foreground pixels from border sampling.
   *
   * This is an internal trial feature. When provided, a border sample is only
   * included if the corresponding mask value is less than or equal to
   * {@link alphaMaskThreshold}. The mask must have the same width and height as
   * the input image, and its data must contain values in `[0, 1]`. It is not
   * re-exported as a standalone public type.
   */
  readonly alphaMask?: {
    readonly width: number;
    readonly height: number;
    readonly data: Float32Array;
  };

  /**
   * Threshold used with {@link alphaMask}.
   *
   * Defaults to 0.1. Samples are included when `mask(x, y) <= alphaMaskThreshold`.
   */
  readonly alphaMaskThreshold?: number;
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
