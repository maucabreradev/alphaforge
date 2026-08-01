import sharp from "sharp";
import type { ImageData, LoadImageOptions } from "./image-types.js";
import { ImageLoadError } from "./image-types.js";

/**
 * Decode an image file using sharp and normalize it to RGBA8.
 *
 * @param path - File system path to the image.
 * @param options - Loading options.
 * @returns Normalized RGBA8 image data.
 * @throws ImageLoadError when the file cannot be read or decoded.
 */
export async function loadImageWithSharp(
  path: string,
  options: LoadImageOptions = {},
): Promise<ImageData> {
  const requestedFormat = options.format ?? "rgba8";

  if (requestedFormat !== "rgba8") {
    throw new ImageLoadError(`Unsupported pixel format: ${requestedFormat}`, {
      context: { path },
    });
  }

  try {
    const { data, info } = await sharp(path)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    return {
      width: info.width,
      height: info.height,
      channels: info.channels,
      format: "rgba8",
      data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
      path,
    };
  } catch (error) {
    throw new ImageLoadError(`Failed to load image from ${path}`, {
      cause: error,
      context: { path },
    });
  }
}
