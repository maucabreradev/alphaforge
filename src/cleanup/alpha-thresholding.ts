import type { AlphaChannelData } from "../reconstruction/index.js";
import { CleanupError } from "./cleanup-errors.js";
import type { AlphaThresholdOptions } from "./cleanup-types.js";

/**
 * Apply deterministic alpha thresholding.
 *
 * For every pixel:
 * - alpha < alphaLow  -> 0
 * - alpha > alphaHigh -> 1
 * - otherwise         -> unchanged
 *
 * The input alpha channel is not mutated.
 *
 * @param alpha - The alpha channel to threshold.
 * @param options - The lower and upper threshold values.
 * @returns A new alpha channel with thresholded values.
 * @throws CleanupError when the configuration is invalid.
 */
export function applyAlphaThresholding(
  alpha: AlphaChannelData,
  options: AlphaThresholdOptions,
): AlphaChannelData {
  const { alphaLow, alphaHigh } = options;

  validateThresholds(alphaLow, alphaHigh);
  validateAlphaChannel(alpha);

  const pixelCount = alpha.width * alpha.height;
  const output = new Float32Array(pixelCount);

  for (let pixel = 0; pixel < pixelCount; pixel++) {
    const value = alpha.data[pixel];
    if (value < alphaLow) {
      output[pixel] = 0;
    } else if (value > alphaHigh) {
      output[pixel] = 1;
    } else {
      output[pixel] = value;
    }
  }

  return {
    width: alpha.width,
    height: alpha.height,
    channels: 1,
    format: "alpha",
    data: output,
  };
}

function validateThresholds(alphaLow: number, alphaHigh: number): void {
  if (!Number.isFinite(alphaLow) || !Number.isFinite(alphaHigh)) {
    throw new CleanupError("Threshold values must be finite numbers.");
  }

  if (alphaLow < 0 || alphaHigh > 1) {
    throw new CleanupError("Threshold values must be within [0, 1].");
  }

  if (alphaLow > alphaHigh) {
    throw new CleanupError(`alphaLow (${alphaLow}) must not exceed alphaHigh (${alphaHigh}).`);
  }
}

function validateAlphaChannel(alpha: AlphaChannelData): void {
  if (alpha.format !== "alpha" || alpha.channels !== 1) {
    throw new CleanupError(
      `Alpha channel must have format "alpha" and 1 channel, got format "${alpha.format}" and ${alpha.channels} channels.`,
    );
  }

  if (!Number.isInteger(alpha.width) || alpha.width <= 0) {
    throw new CleanupError(`Alpha channel width must be a positive integer, got ${alpha.width}.`);
  }

  if (!Number.isInteger(alpha.height) || alpha.height <= 0) {
    throw new CleanupError(`Alpha channel height must be a positive integer, got ${alpha.height}.`);
  }

  const expectedLength = alpha.width * alpha.height;
  if (alpha.data.length !== expectedLength) {
    throw new CleanupError(
      `Alpha channel buffer length ${alpha.data.length} does not match expected ${expectedLength}.`,
    );
  }
}
