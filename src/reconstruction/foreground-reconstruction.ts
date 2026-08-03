import type { LinearImageData } from "../color/index.js";
import type { AlphaChannelData } from "./alpha-types.js";
import type { ForegroundImageData, ReconstructForegroundOptions } from "./foreground-types.js";
import type { ReconstructionInput } from "./reconstruction-types.js";
import { ForegroundReconstructionError } from "./foreground-errors.js";

const EXPECTED_OBSERVATION_FORMAT = "linear-rgba8";
const EXPECTED_OBSERVATION_CHANNELS = 4;
const EXPECTED_ALPHA_FORMAT = "alpha";
const EXPECTED_ALPHA_CHANNELS = 1;
const ALPHA_THRESHOLD = 0.01;

/**
 * Reconstruct the original foreground color from two linear RGB observations,
 * their known background colors, and a previously reconstructed alpha channel.
 *
 * AlphaForge requires two observations of the same foreground against different
 * known backgrounds. Both observations participate equally in foreground
 * recovery. For each pixel, a foreground estimate is recovered from each
 * observation using the inverse of the Porter–Duff "over" operator:
 *
 *   F = (C - (1 - α)B) / α
 *
 * The two estimates are then averaged to produce a single symmetric result.
 *
 * Pixels where the alpha value is below ALPHA_THRESHOLD default to the neutral
 * foreground color (0, 0, 0) rather than applying the division. All recovered
 * foreground color channels are strictly clamped to the physical range [0, 1].
 *
 * @param options - The two observations, their backgrounds, and reconstructed alpha.
 * @returns A three-channel linear RGB foreground image.
 * @throws ForegroundReconstructionError when the inputs are invalid or
 *   dimensions do not match.
 */
export function reconstructForeground(options: ReconstructForegroundOptions): ForegroundImageData {
  const { inputs, alpha } = options;
  const [input1, input2] = inputs;

  validateInput(input1, "inputs[0]");
  validateInput(input2, "inputs[1]");
  validateAlpha(alpha);

  if (
    input1.observation.width !== alpha.width ||
    input1.observation.height !== alpha.height ||
    input2.observation.width !== alpha.width ||
    input2.observation.height !== alpha.height
  ) {
    throw new ForegroundReconstructionError(
      `Observations and alpha dimensions must match. ` +
        `Observation 1 is ${input1.observation.width}x${input1.observation.height}, ` +
        `observation 2 is ${input2.observation.width}x${input2.observation.height}, ` +
        `alpha is ${alpha.width}x${alpha.height}.`,
    );
  }

  const pixelCount = alpha.width * alpha.height;
  const output = new Float32Array(pixelCount * 3);

  for (let pixel = 0; pixel < pixelCount; pixel++) {
    const observationIndex = pixel * EXPECTED_OBSERVATION_CHANNELS;
    const alphaValue = alpha.data[pixel];
    const outputIndex = pixel * 3;

    validateAlphaChannel(alphaValue, pixel);

    if (alphaValue < ALPHA_THRESHOLD) {
      output[outputIndex] = 0;
      output[outputIndex + 1] = 0;
      output[outputIndex + 2] = 0;
      continue;
    }

    const oneMinusAlpha = 1 - alphaValue;

    const recovered1 = recoverForegroundFromObservation(
      input1.observation,
      input1.background,
      observationIndex,
      oneMinusAlpha,
      alphaValue,
      pixel,
    );
    const recovered2 = recoverForegroundFromObservation(
      input2.observation,
      input2.background,
      observationIndex,
      oneMinusAlpha,
      alphaValue,
      pixel,
    );

    output[outputIndex] = Math.max(0, Math.min(1, (recovered1[0] + recovered2[0]) / 2));
    output[outputIndex + 1] = Math.max(0, Math.min(1, (recovered1[1] + recovered2[1]) / 2));
    output[outputIndex + 2] = Math.max(0, Math.min(1, (recovered1[2] + recovered2[2]) / 2));
  }

  return {
    width: alpha.width,
    height: alpha.height,
    channels: 3,
    format: "linear-rgb",
    data: output,
  };
}

function recoverForegroundFromObservation(
  observation: LinearImageData,
  background: readonly [number, number, number],
  observationIndex: number,
  oneMinusAlpha: number,
  alphaValue: number,
  pixel: number,
): readonly [number, number, number] {
  validateObservationChannel(observation.data[observationIndex], "red", pixel);
  validateObservationChannel(observation.data[observationIndex + 1], "green", pixel);
  validateObservationChannel(observation.data[observationIndex + 2], "blue", pixel);
  validateObservationChannel(observation.data[observationIndex + 3], "alpha", pixel);

  return [
    (observation.data[observationIndex] - oneMinusAlpha * background[0]) / alphaValue,
    (observation.data[observationIndex + 1] - oneMinusAlpha * background[1]) / alphaValue,
    (observation.data[observationIndex + 2] - oneMinusAlpha * background[2]) / alphaValue,
  ];
}

function validateInput(input: ReconstructionInput, label: string): void {
  validateObservation(input.observation, label);
  validateBackground(input.background, label);
}

function validateObservation(observation: LinearImageData, label: string): void {
  if (observation.format !== EXPECTED_OBSERVATION_FORMAT) {
    throw new ForegroundReconstructionError(
      `${label} observation must have format ${EXPECTED_OBSERVATION_FORMAT}, got ${observation.format}.`,
    );
  }

  if (observation.channels !== EXPECTED_OBSERVATION_CHANNELS) {
    throw new ForegroundReconstructionError(
      `${label} observation must have ${EXPECTED_OBSERVATION_CHANNELS} channels, got ${observation.channels}.`,
    );
  }

  if (!Number.isInteger(observation.width) || observation.width <= 0) {
    throw new ForegroundReconstructionError(
      `${label} observation must have a positive integer width, got ${observation.width}.`,
    );
  }

  if (!Number.isInteger(observation.height) || observation.height <= 0) {
    throw new ForegroundReconstructionError(
      `${label} observation must have a positive integer height, got ${observation.height}.`,
    );
  }

  const expectedLength = observation.width * observation.height * EXPECTED_OBSERVATION_CHANNELS;
  if (observation.data.length !== expectedLength) {
    throw new ForegroundReconstructionError(
      `${label} observation pixel buffer length ${observation.data.length} does not match expected ${expectedLength}.`,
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

function validateBackground(background: readonly [number, number, number], label: string): void {
  for (let channel = 0; channel < 3; channel++) {
    const value = background[channel];
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new ForegroundReconstructionError(
        `${label} background color value at index ${channel} must be in [0, 1], got ${value}.`,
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
