import type { LinearImageData } from "../color/index.js";
import type { AlphaChannelData } from "./alpha-types.js";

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
 */
export interface ReconstructForegroundOptions {
  readonly observation: LinearImageData;
  readonly background: readonly [number, number, number];
  readonly alpha: AlphaChannelData;
}
