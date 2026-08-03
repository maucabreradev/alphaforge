import type { AlphaChannelData } from "../reconstruction/index.js";
import type { ForegroundImageData } from "../reconstruction/index.js";

/**
 * A deterministic crop rectangle in integer pixel coordinates.
 */
export interface TrimRect {
  /**
   * X coordinate of the leftmost kept pixel in the original image.
   */
  readonly x: number;

  /**
   * Y coordinate of the topmost kept pixel in the original image.
   */
  readonly y: number;

  /**
   * Width of the cropped rectangle in pixels.
   */
  readonly width: number;

  /**
   * Height of the cropped rectangle in pixels.
   */
  readonly height: number;
}

/**
 * Options for {@link trimTransparentBorders}.
 */
export interface TrimTransparentBordersOptions {
  /**
   * Alpha channel to scan for visible pixels.
   */
  readonly alpha: AlphaChannelData;

  /**
   * Foreground image to crop together with the alpha channel.
   */
  readonly foreground: ForegroundImageData;

  /**
   * Pixels with alpha strictly below this value are treated as transparent.
   *
   * Defaults to {@link DEFAULT_TRIM_ALPHA_THRESHOLD}. Use `0` to trim only
   * mathematically fully-transparent pixels.
   */
  readonly alphaThreshold?: number;
}

/**
 * Result of trimming transparent borders.
 */
export interface TrimTransparentBordersResult {
  /**
   * Cropped alpha channel.
   */
  readonly alpha: AlphaChannelData;

  /**
   * Cropped foreground image.
   */
  readonly foreground: ForegroundImageData;

  /**
   * Crop rectangle in the coordinate space of the original inputs.
   */
  readonly crop: TrimRect;
}

/**
 * Default alpha threshold for transparent border detection.
 *
 * Pixels with alpha below this value are considered transparent margins.
 */
export const DEFAULT_TRIM_ALPHA_THRESHOLD = 0.001;
