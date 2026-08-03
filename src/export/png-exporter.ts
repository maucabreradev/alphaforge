import sharp from "sharp";
import type { LinearImageData } from "../color/index.js";
import { linearToSrgb } from "../color/index.js";
import type { AlphaChannelData } from "../reconstruction/index.js";
import type { ForegroundImageData } from "../reconstruction/index.js";
import { ExportError } from "./export-errors.js";
import type { ExportPngOptions, ExportResult } from "./export-types.js";

/**
 * Export reconstructed foreground and alpha data to a PNG file.
 *
 * The foreground and alpha are combined into a temporary linear RGBA image,
 * converted to sRGB using the existing `linearToSrgb` color conversion, and
 * encoded as a straight-alpha RGBA8 PNG.
 *
 * @param options - Foreground image, alpha channel, and destination path.
 * @returns Path and size of the written PNG file.
 * @throws ExportError when inputs are invalid or the PNG cannot be written.
 */
export async function exportPng(options: ExportPngOptions): Promise<ExportResult> {
  const { foreground, alpha, path } = options;

  validatePath(path);
  validateForegroundImageData(foreground);
  validateAlphaChannelData(alpha);
  validateDimensions(foreground, alpha);

  const pixelCount = foreground.width * foreground.height;
  const linearRgba = new Float32Array(pixelCount * 4);

  for (let pixel = 0; pixel < pixelCount; pixel++) {
    const foregroundIndex = pixel * 3;
    const rgbaIndex = pixel * 4;

    linearRgba[rgbaIndex] = foreground.data[foregroundIndex];
    linearRgba[rgbaIndex + 1] = foreground.data[foregroundIndex + 1];
    linearRgba[rgbaIndex + 2] = foreground.data[foregroundIndex + 2];
    linearRgba[rgbaIndex + 3] = alpha.data[pixel];
  }

  const linearImageData: LinearImageData = {
    width: foreground.width,
    height: foreground.height,
    channels: 4,
    format: "linear-rgba8",
    data: linearRgba,
    path,
  };

  const imageData = linearToSrgb(linearImageData);

  try {
    const info = await sharp(imageData.data, {
      raw: {
        width: imageData.width,
        height: imageData.height,
        channels: 4,
      },
    })
      .png()
      .toFile(path);

    return {
      path,
      bytes: info.size,
    };
  } catch (error) {
    throw new ExportError(`Failed to write PNG file to ${path}`, {
      cause: error,
      context: { path },
    });
  }
}

function validatePath(path: string): void {
  if (typeof path !== "string" || path.length === 0) {
    throw new ExportError("Export path must be a non-empty string");
  }
}

function validateForegroundImageData(foreground: ForegroundImageData): void {
  if (foreground.format !== "linear-rgb" || foreground.channels !== 3) {
    throw new ExportError(
      `Foreground image must have format "linear-rgb" and 3 channels, got format "${foreground.format}" and ${foreground.channels} channels.`,
    );
  }

  validateDimensionsPositive(foreground);

  const expectedLength = foreground.width * foreground.height * 3;
  if (foreground.data.length !== expectedLength) {
    throw new ExportError(
      `Foreground image buffer length ${foreground.data.length} does not match expected ${expectedLength}.`,
    );
  }

  for (let index = 0; index < foreground.data.length; index++) {
    const value = foreground.data[index];
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new ExportError(
        `Foreground value ${value} at index ${index} is outside the valid range [0, 1].`,
      );
    }
  }
}

function validateAlphaChannelData(alpha: AlphaChannelData): void {
  if (alpha.format !== "alpha" || alpha.channels !== 1) {
    throw new ExportError(
      `Alpha channel must have format "alpha" and 1 channel, got format "${alpha.format}" and ${alpha.channels} channels.`,
    );
  }

  validateDimensionsPositive(alpha);

  const expectedLength = alpha.width * alpha.height;
  if (alpha.data.length !== expectedLength) {
    throw new ExportError(
      `Alpha channel buffer length ${alpha.data.length} does not match expected ${expectedLength}.`,
    );
  }

  for (let pixel = 0; pixel < alpha.data.length; pixel++) {
    const value = alpha.data[pixel];
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new ExportError(
        `Alpha value ${value} at pixel ${pixel} is outside the valid range [0, 1].`,
      );
    }
  }
}

function validateDimensionsPositive(image: {
  readonly width: number;
  readonly height: number;
}): void {
  if (!Number.isInteger(image.width) || image.width <= 0) {
    throw new ExportError(`Image width must be a positive integer, got ${image.width}.`);
  }

  if (!Number.isInteger(image.height) || image.height <= 0) {
    throw new ExportError(`Image height must be a positive integer, got ${image.height}.`);
  }
}

function validateDimensions(foreground: ForegroundImageData, alpha: AlphaChannelData): void {
  if (foreground.width !== alpha.width || foreground.height !== alpha.height) {
    throw new ExportError(
      `Foreground and alpha dimensions must match. ` +
        `Foreground is ${foreground.width}x${foreground.height}, ` +
        `alpha is ${alpha.width}x${alpha.height}.`,
    );
  }
}
