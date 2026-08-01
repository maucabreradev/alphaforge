import type { ImageData } from "../../src/io/index.js";

/**
 * Create a synthetic ImageData object for validation tests.
 *
 * Does not perform any real decoding; it is only useful for unit tests
 * that need to inspect metadata and dimensions.
 */
export function createImageData(options: {
  width: number;
  height: number;
  channels?: number;
  format?: string;
  data?: Uint8Array;
  path?: string;
}): ImageData {
  const width = options.width;
  const height = options.height;
  const channels = options.channels ?? 4;
  const format = (options.format ?? "rgba8") as "rgba8";
  const expectedSize = Math.max(0, width * height * channels);
  const data = options.data ?? new Uint8Array(expectedSize);
  const path = options.path ?? "/test/image.png";

  return {
    width,
    height,
    channels,
    format,
    data,
    path,
  };
}
