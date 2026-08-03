import type { AlphaChannelData } from "../reconstruction/index.js";
import type { ForegroundImageData } from "../reconstruction/index.js";
import { TrimError } from "./trim-errors.js";
import type {
  TrimRect,
  TrimTransparentBordersOptions,
  TrimTransparentBordersResult,
} from "./trim-types.js";
import { DEFAULT_TRIM_ALPHA_THRESHOLD } from "./trim-types.js";

/**
 * Remove transparent borders from a reconstructed alpha/foreground pair.
 *
 * The function scans the alpha channel and computes the smallest rectangle
 * containing every pixel whose alpha is strictly greater than
 * {@link DEFAULT_TRIM_ALPHA_THRESHOLD}.
 *
 * The returned alpha, foreground, and crop rectangle are deterministic given
 * identical inputs. The input buffers are never modified.
 *
 * @param options - Alpha channel, foreground image, and optional threshold.
 * @returns The cropped alpha, foreground, and crop rectangle.
 * @throws TrimError when inputs are invalid or no visible pixels exist.
 */
export function trimTransparentBorders(
  options: TrimTransparentBordersOptions,
): TrimTransparentBordersResult {
  const { alpha, foreground } = options;
  const alphaThreshold = options.alphaThreshold ?? DEFAULT_TRIM_ALPHA_THRESHOLD;

  validateAlphaThreshold(alphaThreshold);
  validateAlphaChannel(alpha);
  validateForegroundImage(foreground, alpha);

  const crop = computeBoundingBox(alpha, alphaThreshold);
  if (crop === undefined) {
    throw new TrimError(
      `Cannot trim transparent borders: no visible pixels exist. ` +
        `All alpha values are <= ${alphaThreshold}.`,
      {
        context: { width: alpha.width, height: alpha.height },
      },
    );
  }

  return {
    alpha: cropAlphaChannel(alpha, crop),
    foreground: cropForegroundImage(foreground, crop),
    crop,
  };
}

function validateAlphaThreshold(alphaThreshold: number): void {
  if (!Number.isFinite(alphaThreshold)) {
    throw new TrimError(`alphaThreshold must be finite, got ${alphaThreshold}.`);
  }
  if (alphaThreshold < 0 || alphaThreshold > 1) {
    throw new TrimError(`alphaThreshold must be in the range [0, 1], got ${alphaThreshold}.`);
  }
}

function validateAlphaChannel(alpha: AlphaChannelData): void {
  if (alpha.format !== "alpha" || alpha.channels !== 1) {
    throw new TrimError(
      `Alpha channel must have format "alpha" and 1 channel, got format "${alpha.format}" and ${alpha.channels} channels.`,
    );
  }

  if (!Number.isInteger(alpha.width) || alpha.width <= 0) {
    throw new TrimError(`Alpha channel width must be a positive integer, got ${alpha.width}.`);
  }

  if (!Number.isInteger(alpha.height) || alpha.height <= 0) {
    throw new TrimError(`Alpha channel height must be a positive integer, got ${alpha.height}.`);
  }

  const expectedLength = alpha.width * alpha.height;
  if (alpha.data.length !== expectedLength) {
    throw new TrimError(
      `Alpha channel buffer length ${alpha.data.length} does not match expected ${expectedLength}.`,
    );
  }

  for (let pixel = 0; pixel < expectedLength; pixel++) {
    const value = alpha.data[pixel];
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new TrimError(
        `Alpha value ${value} at pixel ${pixel} is outside the valid range [0, 1].`,
      );
    }
  }
}

function validateForegroundImage(foreground: ForegroundImageData, alpha: AlphaChannelData): void {
  if (foreground.format !== "linear-rgb" || foreground.channels !== 3) {
    throw new TrimError(
      `Foreground image must have format "linear-rgb" and 3 channels, got format "${foreground.format}" and ${foreground.channels} channels.`,
    );
  }

  if (foreground.width !== alpha.width || foreground.height !== alpha.height) {
    throw new TrimError(
      `Foreground image dimensions must match alpha channel dimensions. ` +
        `Foreground is ${foreground.width}x${foreground.height}, alpha is ${alpha.width}x${alpha.height}.`,
    );
  }

  const expectedLength = foreground.width * foreground.height * 3;
  if (foreground.data.length !== expectedLength) {
    throw new TrimError(
      `Foreground image buffer length ${foreground.data.length} does not match expected ${expectedLength}.`,
    );
  }

  for (let pixel = 0; pixel < expectedLength; pixel++) {
    const value = foreground.data[pixel];
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new TrimError(
        `Foreground value ${value} at index ${pixel} is outside the valid range [0, 1].`,
      );
    }
  }
}

function computeBoundingBox(alpha: AlphaChannelData, alphaThreshold: number): TrimRect | undefined {
  let minX = alpha.width;
  let minY = alpha.height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < alpha.height; y++) {
    for (let x = 0; x < alpha.width; x++) {
      const value = alpha.data[y * alpha.width + x];
      if (value > alphaThreshold) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < 0) {
    return undefined;
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

function cropAlphaChannel(alpha: AlphaChannelData, crop: TrimRect): AlphaChannelData {
  const { x, y, width, height } = crop;
  const croppedData = new Float32Array(width * height);

  for (let row = 0; row < height; row++) {
    const sourceRow = y + row;
    const sourceOffset = sourceRow * alpha.width + x;
    const targetOffset = row * width;
    croppedData.set(alpha.data.subarray(sourceOffset, sourceOffset + width), targetOffset);
  }

  return {
    width,
    height,
    channels: 1,
    format: "alpha",
    data: croppedData,
  };
}

function cropForegroundImage(foreground: ForegroundImageData, crop: TrimRect): ForegroundImageData {
  const { x, y, width, height } = crop;
  const croppedData = new Float32Array(width * height * 3);

  for (let row = 0; row < height; row++) {
    const sourceRow = y + row;
    const sourceOffset = sourceRow * foreground.width + x;
    const targetOffset = row * width;

    for (let col = 0; col < width; col++) {
      const sourcePixel = sourceOffset + col;
      const targetPixel = targetOffset + col;
      croppedData[targetPixel * 3] = foreground.data[sourcePixel * 3];
      croppedData[targetPixel * 3 + 1] = foreground.data[sourcePixel * 3 + 1];
      croppedData[targetPixel * 3 + 2] = foreground.data[sourcePixel * 3 + 2];
    }
  }

  return {
    width,
    height,
    channels: 3,
    format: "linear-rgb",
    data: croppedData,
  };
}
