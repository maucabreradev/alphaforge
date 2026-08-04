/**
 * @module
 *
 * PNG encoding boundary for synthetic benchmark fixtures.
 *
 * All fixture generation happens in linear RGB. This module is the only place
 * where sRGB conversion and file encoding occur. It consumes the public
 * AlphaForge API (`linearToSrgb` from `dist/index.js`) for the sRGB
 * conversion, and `sharp` for PNG encoding.
 *
 * PNG encoding quantizes the exact linear ground truth to 8-bit values
 * (1/255 steps). This is the same precision limit real AI-generated assets
 * have; the exact ground truth remains recoverable from the fixture
 * definitions and generator code.
 */

import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import sharp from "sharp";
import { linearToSrgb } from "../../../dist/index.js";

/**
 * Deterministic PNG encoding options. Fixed explicitly so that the same
 * environment always produces the same bytes.
 */
const PNG_OPTIONS = {
  compressionLevel: 9,
  palette: false,
};

/**
 * Convert linear RGBA data to sRGB RGBA8 using the public API.
 *
 * @param {Float32Array} linearRgba - Linear RGBA, `width * height * 4`.
 * @param {number} width
 * @param {number} height
 * @returns {Uint8Array} sRGB RGBA8 pixels.
 */
export function encodeLinearRgbaToSrgb(linearRgba, width, height) {
  const converted = linearToSrgb({
    width,
    height,
    channels: 4,
    format: "linear-rgba8",
    data: linearRgba,
    path: "",
  });
  return converted.data;
}

/**
 * Write a PNG file from raw pixel data using sharp.
 *
 * @param {Uint8Array} data - Raw pixel data.
 * @param {number} width
 * @param {number} height
 * @param {1 | 3 | 4} channels - Channels per pixel.
 * @param {string} filePath - Destination path.
 * @returns {Promise<string>} The written path.
 */
export async function writePng(data, width, height, channels, filePath) {
  await mkdir(dirname(filePath), { recursive: true });
  await sharp(data, { raw: { width, height, channels } }).png(PNG_OPTIONS).toFile(filePath);
  return filePath;
}

/**
 * Write an observation (sRGB-encoded linear RGBA) to a PNG file.
 *
 * @param {Float32Array} linearRgba - Linear RGBA observation.
 * @param {number} width
 * @param {number} height
 * @param {string} filePath
 * @returns {Promise<string>} The written path.
 */
export async function writeObservationPng(linearRgba, width, height, filePath) {
  const srgb = encodeLinearRgbaToSrgb(linearRgba, width, height);
  return writePng(srgb, width, height, 4, filePath);
}

/**
 * Write the ground-truth alpha channel to a grayscale PNG file.
 *
 * @param {Float32Array} alpha - Alpha values in [0, 1].
 * @param {number} width
 * @param {number} height
 * @param {string} filePath
 * @returns {Promise<string>} The written path.
 */
export async function writeAlphaPng(alpha, width, height, filePath) {
  const gray = new Uint8Array(width * height);
  for (let index = 0; index < alpha.length; index += 1) {
    gray[index] = Math.max(0, Math.min(255, Math.round(alpha[index] * 255)));
  }
  return writePng(gray, width, height, 1, filePath);
}

/**
 * Write the ground-truth linear RGB foreground to an sRGB PNG file.
 *
 * The public `linearToSrgb` conversion requires four channels, so the
 * foreground is converted with an alpha of 1 and the alpha channel is
 * dropped before encoding.
 *
 * @param {Float32Array} linearForeground - Linear RGB foreground,
 *   `width * height * 3`.
 * @param {number} width
 * @param {number} height
 * @param {string} filePath
 * @returns {Promise<string>} The written path.
 */
export async function writeForegroundPng(linearForeground, width, height, filePath) {
  const rgba = new Float32Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) {
    const offset = index * 4;
    const foregroundOffset = index * 3;
    rgba[offset] = linearForeground[foregroundOffset];
    rgba[offset + 1] = linearForeground[foregroundOffset + 1];
    rgba[offset + 2] = linearForeground[foregroundOffset + 2];
    rgba[offset + 3] = 1;
  }

  const srgb = encodeLinearRgbaToSrgb(rgba, width, height);
  const rgb = new Uint8Array(width * height * 3);
  for (let index = 0; index < width * height; index += 1) {
    const offset = index * 4;
    const rgbOffset = index * 3;
    rgb[rgbOffset] = srgb[offset];
    rgb[rgbOffset + 1] = srgb[offset + 1];
    rgb[rgbOffset + 2] = srgb[offset + 2];
  }

  return writePng(rgb, width, height, 3, filePath);
}
