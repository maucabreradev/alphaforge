import type { AlphaChannelData } from "./alpha-types.js";
import type { ReconstructionInput } from "./reconstruction-types.js";

/**
 * A reconstructed foreground image in linear RGB color space.
 *
 * Contains three channels per pixel (red, green, blue) in the range [0, 1].
 * The alpha channel is not included here; it remains an independent
 * AlphaChannelData produced by the alpha reconstruction stage.
 */
export interface ForegroundImageData {
  readonly width: number;
  readonly height: number;
  readonly channels: 3;
  readonly format: "linear-rgb";
  readonly data: Float32Array;
}

/**
 * Options for {@link reconstructForeground}.
 *
 * Both observations and their corresponding backgrounds are required. The
 * function treats them as equal inputs: it recovers a foreground estimate from
 * each observation and averages the two results. This guarantees that the final
 * foreground does not depend on observation order.
 */
export interface ReconstructForegroundOptions {
  /**
   * Two aligned linear RGB observations and their known backgrounds.
   *
   * The order of the two inputs does not affect the result.
   */
  readonly inputs: readonly [ReconstructionInput, ReconstructionInput];

  /**
   * Reconstructed scalar alpha channel produced by {@link reconstructAlpha}.
   */
  readonly alpha: AlphaChannelData;
}
