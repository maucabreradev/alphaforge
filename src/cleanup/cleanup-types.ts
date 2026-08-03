import type { AlphaChannelData } from "../reconstruction/index.js";
import type { ForegroundImageData } from "../reconstruction/index.js";
import type { ColorDecontaminationOptions } from "./color-decontamination.js";

export type { ColorDecontaminationOptions } from "./color-decontamination.js";

/**
 * Options for the alpha thresholding cleanup stage.
 */
export interface AlphaThresholdOptions {
  /**
   * Pixels with alpha strictly below this value become fully transparent.
   */
  readonly alphaLow: number;

  /**
   * Pixels with alpha strictly above this value become fully opaque.
   */
  readonly alphaHigh: number;
}

/**
 * Connectivity model for connected-component analysis.
 */
export type Connectivity = 4 | 8;

/**
 * Options for the noise removal cleanup stage.
 */
export interface NoiseRemovalOptions {
  /**
   * Connected components of foreground alpha smaller than this size (in pixels)
   * are removed.
   */
  readonly maxArtifactSize: number;

  /**
   * Pixel connectivity for component analysis. Defaults to 4.
   */
  readonly connectivity?: Connectivity;
}

/**
 * Supported structuring element shapes.
 */
export type StructuringElementShape = "square" | "disk" | "cross";

/**
 * Options for a single morphological operation.
 */
export interface StructuringElementOptions {
  /**
   * Shape of the structuring element.
   */
  readonly shape: StructuringElementShape;

  /**
   * Radius of the structuring element in pixels.
   */
  readonly radius: number;
}

/**
 * Options for the alpha median filter cleanup stage.
 */
export interface AlphaMedianFilterOptions {
  /**
   * Window size of the median filter. Must be a positive odd integer.
   *
   * A 3x3 window preserves thin details while removing single-pixel noise.
   * Larger windows remove more noise but may blur fine details.
   */
  readonly windowSize: number;
}

/**
 * Options for the morphology cleanup stage.
 *
 * Opening is performed before closing. Either operation may be omitted by
 * leaving its option undefined.
 */
export interface MorphologyOptions {
  /**
   * Optional morphological opening stage.
   */
  readonly opening?: StructuringElementOptions;

  /**
   * Optional morphological closing stage.
   */
  readonly closing?: StructuringElementOptions;
}

/**
 * Options for the deterministic cleanup pipeline.
 *
 * The pipeline order is fixed and always runs:
 *
 *   1. Alpha thresholding
 *   2. Noise removal
 *   3. Alpha median filter
 *   4. Morphological cleanup
 *   5. Color decontamination (only when foreground is provided)
 *
 * A stage is enabled only when its corresponding options are provided.
 * The optional foreground image is passed through unchanged unless color
 * decontamination is configured.
 */
export interface CleanupOptions {
  /**
   * Alpha channel to clean.
   */
  readonly alpha: AlphaChannelData;

  /**
   * Optional foreground image. When provided, it is returned unchanged unless
   * color decontamination is enabled.
   */
  readonly foreground?: ForegroundImageData;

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
   * Requires a foreground image to be provided. The decontamination uses the
   * cleaned alpha channel to gate the correction.
   */
  readonly colorDecontamination?: ColorDecontaminationOptions;
}

/**
 * Result of the deterministic cleanup pipeline.
 */
export interface CleanupResult {
  /**
   * Cleaned alpha channel.
   */
  readonly alpha: AlphaChannelData;

  /**
   * The foreground image, if it was provided. Modified when color
   * decontamination is enabled; otherwise unchanged.
   */
  readonly foreground?: ForegroundImageData;
}
