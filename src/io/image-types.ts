/**
 * Normalized pixel format used by all AlphaForge processing.
 *
 * Currently only RGBA 8-bit per channel is supported.
 */
export type PixelFormat = "rgba8";

/**
 * Immutable decoded image data.
 *
 * The buffer is owned by the caller after loading. AlphaForge processing
 * assumes `rgba8` data with four bytes per pixel in RGBA order.
 */
export interface ImageData {
  readonly width: number;
  readonly height: number;
  readonly channels: number;
  readonly format: PixelFormat;
  readonly data: Uint8Array;
  readonly path: string;
}

/**
 * Options for loading an image.
 *
 * Intentionally minimal in this milestone; future versions may allow
 * Buffer / Uint8Array sources or forced pixel formats.
 */
export interface LoadImageOptions {
  readonly format?: PixelFormat;
}

/**
 * Error thrown when an image cannot be loaded or decoded.
 *
 * The original error is preserved in `cause` and the requested path is
 * included in `context` so callers can produce actionable diagnostics.
 */
export class ImageLoadError extends Error {
  constructor(
    message: string,
    options: {
      readonly cause?: unknown;
      readonly context?: { readonly path: string };
    } = {},
  ) {
    super(message);
    this.name = "ImageLoadError";
    this.cause = options.cause;
    this.context = options.context;
  }

  readonly cause?: unknown;
  readonly context?: { readonly path: string };
}
