import type { AlphaChannelData, ForegroundImageData } from "../reconstruction/index.js";
import type {
  AlphaMedianFilterOptions,
  AlphaThresholdOptions,
  ColorDecontaminationOptions,
  MorphologyOptions,
  NoiseRemovalOptions,
} from "../cleanup/index.js";
import type { TrimRect, TrimTransparentBordersOptions } from "../trim/index.js";

/**
 * Configuration for optional cleanup stages inside the reconstruction pipeline.
 *
 * The pipeline supplies the alpha channel and foreground image after
 * reconstruction, so callers only configure the stage-specific options.
 */
export interface ReconstructPipelineCleanupOptions {
  /**
   * Optional alpha thresholding stage.
   */
  readonly threshold?: AlphaThresholdOptions;

  /**
   * Optional noise removal stage.
   */
  readonly noiseRemoval?: NoiseRemovalOptions;

  /**
   * Optional alpha median filter stage.
   */
  readonly alphaMedianFilter?: AlphaMedianFilterOptions;

  /**
   * Optional morphological cleanup stage.
   */
  readonly morphology?: MorphologyOptions;

  /**
   * Optional color decontamination stage.
   *
   * Requires the reconstructed foreground, which the pipeline supplies
   * automatically.
   */
  readonly colorDecontamination?: ColorDecontaminationOptions;
}

/**
 * Options for the full reconstruction pipeline.
 */
export interface ReconstructPipelineOptions {
  /**
   * Path to the first observation image.
   */
  readonly observationAPath: string;

  /**
   * Path to the second observation image.
   */
  readonly observationBPath: string;

  /**
   * Known linear RGB background color used for observation A.
   */
  readonly backgroundA: readonly [number, number, number];

  /**
   * Known linear RGB background color used for observation B.
   */
  readonly backgroundB: readonly [number, number, number];

  /**
   * Optional deterministic cleanup stages.
   */
  readonly cleanup?: ReconstructPipelineCleanupOptions;

  /**
   * Optional transparent-border trimming.
   *
   * When provided, the pipeline computes the tightest bounding box containing
   * visible pixels and crops the alpha channel and foreground image before
   * returning them.
   *
   * In the pipeline context only `alphaThreshold` is consumed: the `alpha` and
   * `foreground` fields are produced internally by the reconstruction stages,
   * so their values in this object are ignored. They remain part of the type
   * because it is shared with the standalone {@link trimTransparentBorders}
   * function.
   */
  readonly trim?: TrimTransparentBordersOptions;

  /**
   * Optional background mismatch validation.
   *
   * When provided, the pipeline compares the declared background colors against
   * the colors measured from the image borders in linear RGB space. If either
   * observation exceeds the configured threshold, the pipeline throws a
   * {@link BackgroundMismatchError} instead of continuing with invalid
   * mathematical assumptions.
   *
   * The default threshold is an engineering default that may be refined by
   * future benchmarking.
   */
  readonly backgroundValidation?: {
    /**
     * Border width in pixels to sample for each observation.
     *
     * Defaults to the library-wide default border width.
     */
    readonly borderWidth?: number;

    /**
     * Maximum acceptable linear RGB distance between declared and measured
     * background colors.
     *
     * Defaults to the library-wide default mismatch threshold.
     */
    readonly threshold?: number;
  };
}

/**
 * Result of the full reconstruction pipeline.
 */
export interface ReconstructPipelineResult {
  /**
   * Reconstructed scalar alpha channel.
   */
  readonly alpha: AlphaChannelData;

  /**
   * Reconstructed linear RGB foreground image.
   */
  readonly foreground: ForegroundImageData;

  /**
   * Crop rectangle applied by transparent-border trimming.
   *
   * Only present when the pipeline was configured with `trim` and the image
   * contains visible pixels.
   */
  readonly crop?: TrimRect;
}
