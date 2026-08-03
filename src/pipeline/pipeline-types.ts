import type { AlphaChannelData, ForegroundImageData } from "../reconstruction/index.js";
import type {
  AlphaThresholdOptions,
  MorphologyOptions,
  NoiseRemovalOptions,
} from "../cleanup/index.js";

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
   * Optional morphological cleanup stage.
   */
  readonly morphology?: MorphologyOptions;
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
}
