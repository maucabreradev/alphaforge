import type { LinearImageData } from "../../src/color/index.js";

/**
 * Create a synthetic LinearImageData object for color tests.
 */
export function createLinearImageData(options: {
  width: number;
  height: number;
  data?: Float32Array;
  path?: string;
}): LinearImageData {
  const width = options.width;
  const height = options.height;
  const channels = 4;
  const expectedSize = Math.max(0, width * height * channels);
  const data = options.data ?? new Float32Array(expectedSize);
  const path = options.path ?? "/test/linear.png";

  return {
    width,
    height,
    channels,
    format: "linear-rgba8",
    data,
    path,
  };
}
