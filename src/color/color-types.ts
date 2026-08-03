/**
 * Immutable decoded image data in linear RGB color space.
 *
 * The buffer is owned by the caller after conversion. AlphaForge processing
 * assumes `linear-rgba8` data with four floats per pixel in RGBA order. All
 * channel values are normalized to the range [0, 1].
 */
export interface LinearImageData {
  readonly width: number;
  readonly height: number;
  readonly channels: number;
  readonly format: "linear-rgba8";
  readonly data: Float32Array;
  readonly path: string;
}
