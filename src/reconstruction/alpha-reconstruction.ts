import type { LinearImageData } from "../color/index.js";
import type { AlphaChannelData, ReconstructAlphaOptions } from "./alpha-types.js";
import { AlphaReconstructionError } from "./alpha-errors.js";

const EXPECTED_FORMAT = "linear-rgba8";
const EXPECTED_CHANNELS = 4;
const EPSILON = 1e-6;

/**
 * Reconstruct a scalar alpha channel from two linear RGB observations of the
 * same foreground against different known backgrounds.
 *
 * Implements the Porter-Duff two-observation model described in the alpha
 * reconstruction specification.
 *
 * For each color channel, the per-channel alpha estimate is:
 *
 *   α_c = 1 - (C1_c - C2_c) / (B1_c - B2_c)
 *
 * Channels where the background denominator is at or below EPSILON are
 * excluded from the aggregation. The valid per-channel estimates are combined
 * using the current default aggregation strategy: the unweighted mean.
 *
 * The final alpha value is strictly clamped to the physical range [0, 1].
 *
 * @param options - The two observations and their backgrounds.
 * @returns A single-channel alpha image.
 * @throws AlphaReconstructionError when the inputs are invalid or numerically
 *   unsafe.
 */
export function reconstructAlpha(options: ReconstructAlphaOptions): AlphaChannelData {
  const { input1, input2 } = options;

  validateObservation(input1.observation, "input1.observation");
  validateObservation(input2.observation, "input2.observation");

  if (
    input1.observation.width !== input2.observation.width ||
    input1.observation.height !== input2.observation.height
  ) {
    throw new AlphaReconstructionError(
      `Observations must have identical dimensions. ` +
        `input1 is ${input1.observation.width}x${input1.observation.height}, ` +
        `input2 is ${input2.observation.width}x${input2.observation.height}.`,
    );
  }

  validateBackground(input1.background, "input1.background");
  validateBackground(input2.background, "input2.background");

  const redDenominator = input1.background[0] - input2.background[0];
  const greenDenominator = input1.background[1] - input2.background[1];
  const blueDenominator = input1.background[2] - input2.background[2];

  const redUsable = Math.abs(redDenominator) > EPSILON;
  const greenUsable = Math.abs(greenDenominator) > EPSILON;
  const blueUsable = Math.abs(blueDenominator) > EPSILON;

  if (!redUsable && !greenUsable && !blueUsable) {
    throw new AlphaReconstructionError(
      `Background colors are too similar: all channel differences are <= ${EPSILON}.`,
    );
  }

  const pixelCount = input1.observation.width * input1.observation.height;
  const output = new Float32Array(pixelCount);

  for (let pixel = 0; pixel < pixelCount; pixel++) {
    const index1 = pixel * EXPECTED_CHANNELS;
    const index2 = pixel * EXPECTED_CHANNELS;

    const red1 = input1.observation.data[index1];
    const green1 = input1.observation.data[index1 + 1];
    const blue1 = input1.observation.data[index1 + 2];
    const alpha1 = input1.observation.data[index1 + 3];

    const red2 = input2.observation.data[index2];
    const green2 = input2.observation.data[index2 + 1];
    const blue2 = input2.observation.data[index2 + 2];
    const alpha2 = input2.observation.data[index2 + 3];

    validateChannel(red1, "input1.observation red", pixel);
    validateChannel(green1, "input1.observation green", pixel);
    validateChannel(blue1, "input1.observation blue", pixel);
    validateChannel(alpha1, "input1.observation alpha", pixel);

    validateChannel(red2, "input2.observation red", pixel);
    validateChannel(green2, "input2.observation green", pixel);
    validateChannel(blue2, "input2.observation blue", pixel);
    validateChannel(alpha2, "input2.observation alpha", pixel);

    const estimates: number[] = [];

    if (redUsable) {
      // α_r = 1 - (C1_r - C2_r) / (B1_r - B2_r)
      estimates.push(1 - (red1 - red2) / redDenominator);
    }

    if (greenUsable) {
      // α_g = 1 - (C1_g - C2_g) / (B1_g - B2_g)
      estimates.push(1 - (green1 - green2) / greenDenominator);
    }

    if (blueUsable) {
      // α_b = 1 - (C1_b - C2_b) / (B1_b - B2_b)
      estimates.push(1 - (blue1 - blue2) / blueDenominator);
    }

    // The background validation above guarantees at least one usable channel.
    const aggregatedAlpha = aggregateAlphaEstimates(estimates);

    output[pixel] = Math.max(0, Math.min(1, aggregatedAlpha));
  }

  return {
    width: input1.observation.width,
    height: input1.observation.height,
    channels: 1,
    format: "alpha",
    data: output,
  };
}

/**
 * Default alpha aggregation strategy: unweighted mean of valid channel estimates.
 *
 * This is the initial reference implementation for v0.1.0. It is deterministic
 * and will remain an internal implementation detail so it can be benchmarked
 * against alternative deterministic estimators (median, weighted mean, robust
 * estimators, etc.) without changing the public API.
 */
function aggregateAlphaEstimates(estimates: readonly number[]): number {
  let sum = 0;
  for (const estimate of estimates) {
    sum += estimate;
  }
  return sum / estimates.length;
}

function validateObservation(observation: LinearImageData, label: string): void {
  if (observation.format !== EXPECTED_FORMAT) {
    throw new AlphaReconstructionError(
      `${label} must have format ${EXPECTED_FORMAT}, got ${observation.format}.`,
    );
  }

  if (observation.channels !== EXPECTED_CHANNELS) {
    throw new AlphaReconstructionError(
      `${label} must have ${EXPECTED_CHANNELS} channels, got ${observation.channels}.`,
    );
  }

  if (!Number.isInteger(observation.width) || observation.width <= 0) {
    throw new AlphaReconstructionError(
      `${label} must have a positive integer width, got ${observation.width}.`,
    );
  }

  if (!Number.isInteger(observation.height) || observation.height <= 0) {
    throw new AlphaReconstructionError(
      `${label} must have a positive integer height, got ${observation.height}.`,
    );
  }

  const expectedLength = observation.width * observation.height * EXPECTED_CHANNELS;
  if (observation.data.length !== expectedLength) {
    throw new AlphaReconstructionError(
      `${label} pixel buffer length ${observation.data.length} does not match expected ${expectedLength}.`,
    );
  }
}

function validateBackground(background: readonly [number, number, number], label: string): void {
  for (let channel = 0; channel < 3; channel++) {
    const value = background[channel];
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new AlphaReconstructionError(
        `${label} color value at index ${channel} must be in [0, 1], got ${value}.`,
      );
    }
  }
}

function validateChannel(value: number, label: string, pixel: number): void {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new AlphaReconstructionError(
      `${label} value ${value} at pixel ${pixel} is outside the valid range [0, 1].`,
    );
  }
}
