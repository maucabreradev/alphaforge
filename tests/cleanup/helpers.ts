import type { AlphaChannelData } from "../../src/reconstruction/index.js";
import type { ForegroundImageData } from "../../src/reconstruction/index.js";

/**
 * Create a minimal AlphaChannelData object for cleanup tests.
 */
export function createAlphaChannelData(options: {
  width: number;
  height: number;
  data?: Float32Array;
}): AlphaChannelData {
  const { width, height } = options;
  const pixelCount = width * height;
  const data = options.data ?? new Float32Array(pixelCount);

  if (data.length !== pixelCount) {
    throw new Error("Alpha data length does not match dimensions");
  }

  return {
    width,
    height,
    channels: 1,
    format: "alpha",
    data,
  };
}

/**
 * Create a minimal ForegroundImageData object for cleanup tests.
 */
export function createForegroundImageData(options: {
  width: number;
  height: number;
  data?: Float32Array;
}): ForegroundImageData {
  const { width, height } = options;
  const pixelCount = width * height;
  const data = options.data ?? new Float32Array(pixelCount * 3);

  if (data.length !== pixelCount * 3) {
    throw new Error("Foreground data length does not match dimensions");
  }

  return {
    width,
    height,
    channels: 3,
    format: "linear-rgb",
    data,
  };
}
