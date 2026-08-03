import type { AlphaChannelData } from "../reconstruction/index.js";
import { CleanupError } from "./cleanup-errors.js";
import type { AlphaMedianFilterOptions } from "./cleanup-types.js";

/**
 * Apply a deterministic median filter to an alpha channel.
 *
 * For each pixel, collects the alpha values in a square window of the given
 * size, sorts them, and outputs the median. Edge pixels are handled by
 * replicating the nearest valid pixel (clamping the window coordinates).
 *
 * The input alpha channel is not mutated.
 *
 * @param alpha - The alpha channel to filter.
 * @param options - Median filter configuration.
 * @returns A new alpha channel after median filtering.
 * @throws CleanupError when the input or configuration is invalid.
 */
export function applyAlphaMedianFilter(
  alpha: AlphaChannelData,
  options: AlphaMedianFilterOptions,
): AlphaChannelData {
  validateAlphaMedianFilterOptions(options);
  validateAlphaChannel(alpha);

  const { windowSize } = options;
  const { width, height } = alpha;
  const pixelCount = width * height;
  const output = new Float32Array(pixelCount);
  const radius = (windowSize - 1) / 2;
  const windowValues = new Float32Array(windowSize * windowSize);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let index = 0;

      for (let dy = -radius; dy <= radius; dy += 1) {
        const sy = clamp(y + dy, 0, height - 1);
        for (let dx = -radius; dx <= radius; dx += 1) {
          const sx = clamp(x + dx, 0, width - 1);
          windowValues[index] = alpha.data[sy * width + sx];
          index += 1;
        }
      }

      windowValues.sort();
      output[y * width + x] = windowValues[Math.floor(windowValues.length / 2)];
    }
  }

  return {
    width,
    height,
    channels: 1,
    format: "alpha",
    data: output,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

function validateAlphaMedianFilterOptions(options: AlphaMedianFilterOptions): void {
  const { windowSize } = options;

  if (!Number.isInteger(windowSize) || windowSize < 1) {
    throw new CleanupError(
      `alphaMedianFilter windowSize must be a positive odd integer, got ${windowSize}.`,
    );
  }

  if (windowSize % 2 === 0) {
    throw new CleanupError(
      `alphaMedianFilter windowSize must be an odd integer, got ${windowSize}.`,
    );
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
