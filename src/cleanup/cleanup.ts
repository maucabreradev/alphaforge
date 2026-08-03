import type { AlphaChannelData } from "../reconstruction/index.js";
import type { ForegroundImageData } from "../reconstruction/index.js";
import { applyAlphaMedianFilter } from "./alpha-median-filter.js";
import { applyAlphaThresholding } from "./alpha-thresholding.js";
import { CleanupError } from "./cleanup-errors.js";
import type { CleanupOptions, CleanupResult } from "./cleanup-types.js";
import { applyNoiseRemoval } from "./noise-removal.js";
import { applyMorphologicalClosing, applyMorphologicalOpening } from "./morphology.js";
import { decontaminateForeground } from "./color-decontamination.js";

/**
 * Run the deterministic cleanup pipeline.
 *
 * The pipeline order is fixed:
 *
 *   1. Alpha thresholding (optional)
 *   2. Noise removal (optional)
 *   3. Alpha median filter (optional)
 *   4. Morphological cleanup (optional)
 *   5. Color decontamination (optional, requires foreground)
 *
 * Within morphology, opening is performed before closing when both are
 * configured. Color decontamination is applied last so it can use the cleaned
 * alpha channel.
 *
 * @param options - Alpha channel, optional foreground, and stage configuration.
 * @returns The cleaned alpha channel and the optionally decontaminated foreground image.
 * @throws CleanupError when inputs are invalid or configuration is invalid.
 */
export function cleanup(options: CleanupOptions): CleanupResult {
  const { alpha, foreground } = options;

  validateAlphaChannel(alpha);

  if (foreground !== undefined) {
    validateForegroundImage(foreground, alpha);
  }

  if (options.colorDecontamination !== undefined && foreground === undefined) {
    throw new CleanupError("colorDecontamination requires a foreground image to be provided.");
  }

  let currentAlpha: AlphaChannelData = copyAlphaChannel(alpha);

  if (options.threshold !== undefined) {
    currentAlpha = applyAlphaThresholding(currentAlpha, options.threshold);
  }

  if (options.noiseRemoval !== undefined) {
    currentAlpha = applyNoiseRemoval(currentAlpha, options.noiseRemoval);
  }

  if (options.alphaMedianFilter !== undefined) {
    currentAlpha = applyAlphaMedianFilter(currentAlpha, options.alphaMedianFilter);
  }

  if (options.morphology !== undefined) {
    if (options.morphology.opening !== undefined) {
      currentAlpha = applyMorphologicalOpening(currentAlpha, options.morphology.opening);
    }
    if (options.morphology.closing !== undefined) {
      currentAlpha = applyMorphologicalClosing(currentAlpha, options.morphology.closing);
    }
  }

  let currentForeground = foreground;
  if (options.colorDecontamination !== undefined && currentForeground !== undefined) {
    currentForeground = decontaminateForeground(
      currentForeground,
      currentAlpha,
      options.colorDecontamination,
    );
  } else if (currentForeground !== undefined) {
    currentForeground = copyForegroundImage(currentForeground);
  }

  return {
    alpha: currentAlpha,
    foreground: currentForeground,
  };
}

function copyAlphaChannel(alpha: AlphaChannelData): AlphaChannelData {
  return {
    width: alpha.width,
    height: alpha.height,
    channels: alpha.channels,
    format: alpha.format,
    data: new Float32Array(alpha.data),
  };
}

function copyForegroundImage(foreground: ForegroundImageData): ForegroundImageData {
  return {
    width: foreground.width,
    height: foreground.height,
    channels: foreground.channels,
    format: foreground.format,
    data: new Float32Array(foreground.data),
  };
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

  for (let pixel = 0; pixel < expectedLength; pixel++) {
    const value = alpha.data[pixel];
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new CleanupError(
        `Alpha value ${value} at pixel ${pixel} is outside the valid range [0, 1].`,
      );
    }
  }
}

function validateForegroundImage(foreground: ForegroundImageData, alpha: AlphaChannelData): void {
  if (foreground.format !== "linear-rgb" || foreground.channels !== 3) {
    throw new CleanupError(
      `Foreground image must have format "linear-rgb" and 3 channels, got format "${foreground.format}" and ${foreground.channels} channels.`,
    );
  }

  if (foreground.width !== alpha.width || foreground.height !== alpha.height) {
    throw new CleanupError(
      `Foreground image dimensions must match alpha channel dimensions. ` +
        `Foreground is ${foreground.width}x${foreground.height}, alpha is ${alpha.width}x${alpha.height}.`,
    );
  }

  const expectedLength = foreground.width * foreground.height * 3;
  if (foreground.data.length !== expectedLength) {
    throw new CleanupError(
      `Foreground image buffer length ${foreground.data.length} does not match expected ${expectedLength}.`,
    );
  }

  for (let pixel = 0; pixel < expectedLength; pixel++) {
    const value = foreground.data[pixel];
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new CleanupError(
        `Foreground value ${value} at index ${pixel} is outside the valid range [0, 1].`,
      );
    }
  }
}
