import type { ImageData, LoadImageOptions } from "./image-types.js";
import { loadImageWithSharp } from "./sharp-loader.js";

export type { ImageData, LoadImageOptions } from "./image-types.js";
export { ImageLoadError } from "./image-types.js";

/**
 * Load and normalize an image file to the AlphaForge RGBA8 representation.
 *
 * @param path - File system path to the image.
 * @param options - Optional loading configuration.
 * @returns Immutable RGBA8 image data.
 * @throws ImageLoadError when loading or decoding fails.
 */
export async function loadImage(path: string, options: LoadImageOptions = {}): Promise<ImageData> {
  return loadImageWithSharp(path, options);
}
