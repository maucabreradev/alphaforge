import type { ForegroundImageData } from "../reconstruction/index.js";
import type { AlphaChannelData } from "../reconstruction/index.js";
import { CleanupError } from "./cleanup-errors.js";

/**
 * Default strength for color decontamination.
 *
 * A value of 0.5 applies a moderate correction; higher values remove more
 * background color but may darken real foreground colors.
 */
export const DEFAULT_DECONTAMINATION_STRENGTH = 0.5;

/**
 * Default linear RGB distance threshold for color decontamination.
 *
 * Correction is strongest when the foreground color is within this distance of
 * the background color and attenuates to zero beyond it.
 */
export const DEFAULT_DECONTAMINATION_DISTANCE_THRESHOLD = 0.2;

/**
 * Options for color decontamination.
 */
export interface ColorDecontaminationOptions {
  /**
   * Background color to remove from the foreground edges.
   *
   * Must be a linear RGB color in [0, 1]^3.
   */
  readonly background: readonly [number, number, number];

  /**
   * Correction strength in [0, 1].
   *
   * Defaults to {@link DEFAULT_DECONTAMINATION_STRENGTH}.
   */
  readonly strength?: number;

  /**
   * Linear RGB distance threshold in [0, 1].
   *
   * Correction is attenuated when the foreground color is farther than this
   * distance from the background color, preserving real foreground colors that
   * happen to be near the background.
   *
   * Defaults to {@link DEFAULT_DECONTAMINATION_DISTANCE_THRESHOLD}.
   */
  readonly distanceThreshold?: number;
}

/**
 * Remove background color spill from foreground edges.
 *
 * The correction is applied using a compositing-based model. For each pixel:
 *
 *   attenuation = max(0, 1 - distance(F, B) / distanceThreshold)
 *   F' = clamp(F - strength * (1 - alpha) * B * attenuation, 0, 1)
 *
 * where F is the foreground color, B is the background color, and alpha is the
 * cleaned alpha value. The correction is gated by alpha * (1 - alpha) so it
 * only affects semi-transparent edge pixels and attenuates by the distance
 * between F and B to avoid damaging real foreground colors.
 *
 * @param foreground - Linear RGB foreground image.
 * @param alpha - Alpha channel matching the foreground dimensions.
 * @param options - Decontamination configuration.
 * @returns A new foreground image with reduced background color spill.
 * @throws CleanupError when inputs are invalid or dimensions mismatch.
 */
export function decontaminateForeground(
  foreground: ForegroundImageData,
  alpha: AlphaChannelData,
  options: ColorDecontaminationOptions,
): ForegroundImageData {
  validateForegroundImage(foreground);
  validateAlphaChannel(alpha);
  validateDimensions(foreground, alpha);

  const strength = options.strength ?? DEFAULT_DECONTAMINATION_STRENGTH;
  const distanceThreshold = options.distanceThreshold ?? DEFAULT_DECONTAMINATION_DISTANCE_THRESHOLD;

  validateStrength(strength);
  validateDistanceThreshold(distanceThreshold);
  validateBackground(options.background);

  const [bR, bG, bB] = options.background;
  const output = new Float32Array(foreground.data.length);
  const pixelCount = foreground.width * foreground.height;

  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    const index = pixel * 3;
    const fR = foreground.data[index];
    const fG = foreground.data[index + 1];
    const fB = foreground.data[index + 2];
    const a = alpha.data[pixel];

    const dR = fR - bR;
    const dG = fG - bG;
    const dB = fB - bB;
    const distance = Math.sqrt(dR * dR + dG * dG + dB * dB);

    const attenuation = Math.max(0, 1 - distance / distanceThreshold);
    const correction = strength * a * (1 - a) * attenuation;

    output[index] = Math.max(0, Math.min(1, fR - correction * bR));
    output[index + 1] = Math.max(0, Math.min(1, fG - correction * bG));
    output[index + 2] = Math.max(0, Math.min(1, fB - correction * bB));
  }

  return {
    width: foreground.width,
    height: foreground.height,
    channels: foreground.channels,
    format: foreground.format,
    data: output,
  };
}

function validateForegroundImage(foreground: ForegroundImageData): void {
  if (foreground.format !== "linear-rgb" || foreground.channels !== 3) {
    throw new CleanupError(
      `Foreground image must have format "linear-rgb" and 3 channels, got format "${foreground.format}" and ${foreground.channels} channels.`,
    );
  }

  if (!Number.isInteger(foreground.width) || foreground.width <= 0) {
    throw new CleanupError(
      `Foreground image width must be a positive integer, got ${foreground.width}.`,
    );
  }

  if (!Number.isInteger(foreground.height) || foreground.height <= 0) {
    throw new CleanupError(
      `Foreground image height must be a positive integer, got ${foreground.height}.`,
    );
  }

  const expectedLength = foreground.width * foreground.height * 3;
  if (foreground.data.length !== expectedLength) {
    throw new CleanupError(
      `Foreground image buffer length ${foreground.data.length} does not match expected ${expectedLength}.`,
    );
  }

  for (let i = 0; i < expectedLength; i += 1) {
    const value = foreground.data[i];
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new CleanupError(
        `Foreground value ${value} at index ${i} is outside the valid range [0, 1].`,
      );
    }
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

  for (let i = 0; i < expectedLength; i += 1) {
    const value = alpha.data[i];
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new CleanupError(
        `Alpha value ${value} at index ${i} is outside the valid range [0, 1].`,
      );
    }
  }
}

function validateDimensions(foreground: ForegroundImageData, alpha: AlphaChannelData): void {
  if (foreground.width !== alpha.width || foreground.height !== alpha.height) {
    throw new CleanupError(
      `Foreground image dimensions must match alpha channel dimensions. ` +
        `Foreground is ${foreground.width}x${foreground.height}, alpha is ${alpha.width}x${alpha.height}.`,
    );
  }
}

function validateStrength(strength: number): void {
  if (!Number.isFinite(strength) || strength < 0 || strength > 1) {
    throw new CleanupError(`strength must be in [0, 1], got ${strength}.`);
  }
}

function validateDistanceThreshold(threshold: number): void {
  if (!Number.isFinite(threshold) || threshold <= 0) {
    throw new CleanupError(`distanceThreshold must be a positive finite number, got ${threshold}.`);
  }
}

function validateBackground(background: readonly [number, number, number]): void {
  for (let i = 0; i < 3; i += 1) {
    const value = background[i];
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new CleanupError(
        `background color value at index ${i} must be in [0, 1], got ${value}.`,
      );
    }
  }
}
