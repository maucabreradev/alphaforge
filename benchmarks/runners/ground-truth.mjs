/**
 * @module
 *
 * Ground-truth decoding for the benchmark runner.
 *
 * The runner consumes the AlphaForge public API for ground-truth PNGs exactly
 * like it consumes the observations: it loads them with `loadImage` and
 * linearizes the foreground with `srgbToLinear` through the public API adapter
 * (`./alphaforge-adapter.mjs`). It never imports fixture definitions or
 * generators, and it never copies reconstruction logic.
 *
 * Ground truth is quantized to 8-bit values by PNG encoding (see ADR-019), so
 * the decoded values are the same precision limit real assets have.
 */

import { loadObservation, toLinearRgb } from "./alphaforge-adapter.mjs";

/**
 * Decode a ground-truth alpha PNG into the metric contract shape.
 *
 * The generator writes alpha as a single-channel grayscale PNG. The public
 * `loadImage` normalizes it to RGBA8, so the red channel holds the quantized
 * alpha value.
 *
 * @param {string} path - Absolute path to the expected alpha PNG.
 * @returns {Promise<{ width: number; height: number; channels: 1; format: "alpha"; data: Float32Array }>}
 */
export async function decodeExpectedAlpha(path) {
  const image = await loadObservation(path);
  const pixelCount = image.width * image.height;
  const data = new Float32Array(pixelCount);

  for (let index = 0; index < pixelCount; index += 1) {
    data[index] = image.data[index * 4] / 255;
  }

  return {
    width: image.width,
    height: image.height,
    channels: 1,
    format: "alpha",
    data,
  };
}

/**
 * Decode a ground-truth foreground PNG into the metric contract shape.
 *
 * The generator writes the foreground as a 3-channel sRGB PNG (alpha always
 * 1). It is linearized with the public `srgbToLinear` conversion and the
 * alpha channel is dropped, producing a 3-channel linear RGB image.
 *
 * @param {string} path - Absolute path to the expected foreground PNG.
 * @returns {Promise<{ width: number; height: number; channels: 3; format: "linear-rgb"; data: Float32Array }>}
 */
export async function decodeExpectedForeground(path) {
  const image = await loadObservation(path);
  const linear = toLinearRgb(image);
  const pixelCount = image.width * image.height;
  const data = new Float32Array(pixelCount * 3);

  for (let index = 0; index < pixelCount; index += 1) {
    const rgbaOffset = index * 4;
    const rgbOffset = index * 3;
    data[rgbOffset] = linear.data[rgbaOffset];
    data[rgbOffset + 1] = linear.data[rgbaOffset + 1];
    data[rgbOffset + 2] = linear.data[rgbaOffset + 2];
  }

  return {
    width: image.width,
    height: image.height,
    channels: 3,
    format: "linear-rgb",
    data,
  };
}
