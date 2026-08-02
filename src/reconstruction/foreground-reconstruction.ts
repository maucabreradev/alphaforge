import type { LinearImageData } from "../color/index.js";
import type { AlphaChannelData } from "./alpha-types.js";
import type { ForegroundImageData, ReconstructForegroundOptions } from "./foreground-types.js";
import { ForegroundReconstructionError } from "./foreground-errors.js";

const EXPECTED_OBSERVATION_FORMAT = "linear-rgba8";
const EXPECTED_OBSERVATION_CHANNELS = 4;
const EXPECTED_ALPHA_FORMAT = "alpha";
const EXPECTED_ALPHA_CHANNELS = 1;
const ALPHA_THRESHOLD = 0.01;

/**
 * Reconstruct the original foreground color from a linear RGB observation,
 * its known background color, and a previously reconstructed alpha channel.
 *
 * Implements the inverse of the Porter–Duff "over" operator:
 *
 *   F = (C - (1 - α)B) / α
 *
 * Per the foreground reconstruction specification, pixels where the alpha value
 * is below ALPHA_THRESHOLD default to the neutral foreground color (0, 0, 0)
 * rather than applying the division. All recovered foreground color channels are
 * strictly clamped to the physical range [0, 1].
 *
 * @param options - The observation, background, and reconstructed alpha.
 * @returns A three-channel linear RGB foreground image.
 * @throws ForegroundReconstructionError when the inputs are invalid or
 *   dimensions do not match.
 */
export function reconstructForeground(options: ReconstructForegroundOptions): ForegroundImageData {
  const { observation, background, alpha } = options;

  validateObservation(observation);
  validateAlpha(alpha);
  validateBackground(background);

  if (observation.width !== alpha.width || observation.height !== alpha.height) {
    throw new ForegroundReconstructionError(
      `Observation and alpha dimensions must match. ` +
        `Observation is ${observation.width}x${observation.height}, ` +
        `alpha is ${alpha.width}x${alpha.height}.`,
    );
  }

  const pixelCount = observation.width * observation.height;
  const output = new Float32Array(pixelCount * 3);

  for (let pixel = 0; pixel < pixelCount; pixel++) {
    const observationIndex = pixel * EXPECTED_OBSERVATION_CHANNELS;
    const alphaValue = alpha.data[pixel];
    const outputIndex = pixel * 3;

    validateAlphaChannel(alphaValue, pixel);
    validateObservationChannel(observation.data[observationIndex], "red", pixel);
    validateObservationChannel(observation.data[observationIndex + 1], "green", pixel);
    validateObservationChannel(observation.data[observationIndex + 2], "blue", pixel);
    validateObservationChannel(observation.data[observationIndex + 3], "alpha", pixel);

    if (alphaValue < ALPHA_THRESHOLD) {
      output[outputIndex] = 0;
      output[outputIndex + 1] = 0;
      output[outputIndex + 2] = 0;
      continue;
    }

    const oneMinusAlpha = 1 - alphaValue;

    for (let channel = 0; channel < 3; channel++) {
      const observed = observation.data[observationIndex + channel];
      const recovered = (observed - oneMinusAlpha * background[channel]) / alphaValue;
      output[outputIndex + channel] = Math.max(0, Math.min(1, recovered));
    }
  }

  return {
    width: observation.width,
    height: observation.height,
    channels: 3,
    format: "linear-rgb",
    data: output,
  };
}

function validateObservation(observation: LinearImageData): void {
  if (observation.format !== EXPECTED_OBSERVATION_FORMAT) {
    throw new ForegroundReconstructionError(
      `Observation must have format ${EXPECTED_OBSERVATION_FORMAT}, got ${observation.format}.`,
    );
  }

  if (observation.channels !== EXPECTED_OBSERVATION_CHANNELS) {
    throw new ForegroundReconstructionError(
      `Observation must have ${EXPECTED_OBSERVATION_CHANNELS} channels, got ${observation.channels}.`,
    );
  }

  if (!Number.isInteger(observation.width) || observation.width <= 0) {
    throw new ForegroundReconstructionError(
      `Observation must have a positive integer width, got ${observation.width}.`,
    );
  }

  if (!Number.isInteger(observation.height) || observation.height <= 0) {
    throw new ForegroundReconstructionError(
      `Observation must have a positive integer height, got ${observation.height}.`,
    );
  }

  const expectedLength = observation.width * observation.height * EXPECTED_OBSERVATION_CHANNELS;
  if (observation.data.length !== expectedLength) {
    throw new ForegroundReconstructionError(
      `Observation pixel buffer length ${observation.data.length} does not match expected ${expectedLength}.`,
    );
  }
}

function validateAlpha(alpha: AlphaChannelData): void {
  if (alpha.format !== EXPECTED_ALPHA_FORMAT) {
    throw new ForegroundReconstructionError(
      `Alpha channel must have format ${EXPECTED_ALPHA_FORMAT}, got ${alpha.format}.`,
    );
  }

  if (alpha.channels !== EXPECTED_ALPHA_CHANNELS) {
    throw new ForegroundReconstructionError(
      `Alpha channel must have ${EXPECTED_ALPHA_CHANNELS} channels, got ${alpha.channels}.`,
    );
  }

  if (!Number.isInteger(alpha.width) || alpha.width <= 0) {
    throw new ForegroundReconstructionError(
      `Alpha channel must have a positive integer width, got ${alpha.width}.`,
    );
  }

  if (!Number.isInteger(alpha.height) || alpha.height <= 0) {
    throw new ForegroundReconstructionError(
      `Alpha channel must have a positive integer height, got ${alpha.height}.`,
    );
  }

  const expectedLength = alpha.width * alpha.height;
  if (alpha.data.length !== expectedLength) {
    throw new ForegroundReconstructionError(
      `Alpha pixel buffer length ${alpha.data.length} does not match expected ${expectedLength}.`,
    );
  }
}

function validateBackground(background: readonly [number, number, number]): void {
  for (let channel = 0; channel < 3; channel++) {
    const value = background[channel];
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new ForegroundReconstructionError(
        `Background color value at index ${channel} must be in [0, 1], got ${value}.`,
      );
    }
  }
}

function validateObservationChannel(value: number, channel: string, pixel: number): void {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new ForegroundReconstructionError(
      `Observation ${channel} value ${value} at pixel ${pixel} is outside the valid range [0, 1].`,
    );
  }
}

function validateAlphaChannel(value: number, pixel: number): void {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new ForegroundReconstructionError(
      `Alpha value ${value} at pixel ${pixel} is outside the valid range [0, 1].`,
    );
  }
}
