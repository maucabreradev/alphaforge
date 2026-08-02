import type { AlphaChannelData } from "../reconstruction/index.js";
import type { ForegroundImageData } from "../reconstruction/index.js";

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
 *   3. Morphological cleanup
 *
 * A stage is enabled only when its corresponding options are provided.
 * The optional foreground image is passed through unchanged.
 */
export interface CleanupOptions {
  /**
   * Alpha channel to clean.
   */
  readonly alpha: AlphaChannelData;

  /**
   * Optional foreground image. When provided, it is returned unchanged.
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
   * Optional morphological cleanup stage.
   */
  readonly morphology?: MorphologyOptions;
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
   * The foreground image, if it was provided, passed through unchanged.
   */
  readonly foreground?: ForegroundImageData;
}
