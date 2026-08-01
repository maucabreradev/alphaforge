import type { ImageData } from "../io/index.js";
import type { LinearImageData } from "./color-types.js";
import { ColorConversionError } from "./color-errors.js";
import { linearToSrgbChannel, srgbToLinearChannel } from "./srgb.js";

const EXPECTED_CHANNELS = 4;

function validateImageData(image: ImageData): void {
  if (image.format !== "rgba8") {
    throw new ColorConversionError(`Expected rgba8 format, got ${image.format}`);
  }

  if (image.channels !== EXPECTED_CHANNELS) {
    throw new ColorConversionError(`Expected ${EXPECTED_CHANNELS} channels, got ${image.channels}`);
  }

  const expectedLength = image.width * image.height * EXPECTED_CHANNELS;
  if (image.data.length !== expectedLength) {
    throw new ColorConversionError(
      `Pixel buffer length ${image.data.length} does not match expected length ${expectedLength}`,
    );
  }
}

function validateLinearImageData(linear: LinearImageData): void {
  if (linear.format !== "linear-rgba8") {
    throw new ColorConversionError(`Expected linear-rgba8 format, got ${linear.format}`);
  }

  if (linear.channels !== EXPECTED_CHANNELS) {
    throw new ColorConversionError(
      `Expected ${EXPECTED_CHANNELS} channels, got ${linear.channels}`,
    );
  }

  const expectedLength = linear.width * linear.height * EXPECTED_CHANNELS;
  if (linear.data.length !== expectedLength) {
    throw new ColorConversionError(
      `Linear pixel buffer length ${linear.data.length} does not match expected length ${expectedLength}`,
    );
  }
}

function toUint8(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value * 255)));
}

/**
 * Convert an RGBA8 image to linear RGB color space.
 *
 * The alpha channel is preserved as a normalized value in the range [0, 1].
 * The returned image is immutable; the input image is not modified.
 *
 * @param image - The RGBA8 image to convert.
 * @returns A new image in linear RGB color space.
 * @throws ColorConversionError when the input format is not supported.
 */
export function srgbToLinear(image: ImageData): LinearImageData {
  validateImageData(image);

  const pixelCount = image.width * image.height;
  const data = new Float32Array(pixelCount * EXPECTED_CHANNELS);

  for (let i = 0; i < image.data.length; i += EXPECTED_CHANNELS) {
    data[i] = srgbToLinearChannel(image.data[i] / 255);
    data[i + 1] = srgbToLinearChannel(image.data[i + 1] / 255);
    data[i + 2] = srgbToLinearChannel(image.data[i + 2] / 255);
    data[i + 3] = image.data[i + 3] / 255;
  }

  return {
    width: image.width,
    height: image.height,
    channels: EXPECTED_CHANNELS,
    format: "linear-rgba8",
    data,
    path: image.path,
  };
}

/**
 * Convert a linear RGB image to sRGB color space.
 *
 * The alpha channel is restored to the range [0, 255]. The returned image is
 * immutable; the input image is not modified.
 *
 * @param linear - The linear RGB image to convert.
 * @returns A new RGBA8 image in sRGB color space.
 * @throws ColorConversionError when the input format is not supported.
 */
export function linearToSrgb(linear: LinearImageData): ImageData {
  validateLinearImageData(linear);

  const pixelCount = linear.width * linear.height;
  const data = new Uint8Array(pixelCount * EXPECTED_CHANNELS);

  for (let i = 0; i < linear.data.length; i += EXPECTED_CHANNELS) {
    data[i] = toUint8(linearToSrgbChannel(linear.data[i]));
    data[i + 1] = toUint8(linearToSrgbChannel(linear.data[i + 1]));
    data[i + 2] = toUint8(linearToSrgbChannel(linear.data[i + 2]));
    data[i + 3] = toUint8(linear.data[i + 3]);
  }

  return {
    width: linear.width,
    height: linear.height,
    channels: EXPECTED_CHANNELS,
    format: "rgba8",
    data,
    path: linear.path,
  };
}
