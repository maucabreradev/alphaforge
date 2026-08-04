/**
 * Pure value validators for CLI flags.
 *
 * Every function throws {@link CliUsageError} (exit code 2) when the supplied
 * value is malformed. These functions import no library code and are fully
 * unit-testable without a build.
 */

import { CliUsageError } from "../errors.js";

export interface SrgbColor {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export type StructuringElementShape = "square" | "disk" | "cross";

export interface StructuringElement {
  readonly shape: StructuringElementShape;
  readonly radius: number;
}

/**
 * Parse an sRGB color in the form "r,g,b" with 0-255 integer channels.
 */
export function parseSrgbColor(value: string, flagName: string): SrgbColor {
  const parts = value.split(",").map((part) => part.trim());

  if (parts.length !== 3) {
    throw new CliUsageError(
      `Flag ${flagName} expects an sRGB color in the form "r,g,b" with 0-255 integer values, got "${value}".`,
    );
  }

  const channels = parts.map((part) => {
    const number = Number(part);
    if (!Number.isInteger(number)) {
      throw new CliUsageError(
        `Flag ${flagName} expects integer channel values, got "${part}" in "${value}".`,
      );
    }
    return number;
  });

  const [r, g, b] = channels;
  if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) {
    throw new CliUsageError(
      `Flag ${flagName} expects channel values in the range 0-255, got "${value}".`,
    );
  }

  return { r, g, b };
}

/**
 * Parse a finite number within an inclusive range.
 */
export function parseNumberInRange(
  value: string,
  flagName: string,
  min: number,
  max: number,
): number {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    throw new CliUsageError(`Flag ${flagName} expects a number, got "${value}".`);
  }
  if (number < min || number > max) {
    throw new CliUsageError(
      `Flag ${flagName} expects a value in the range ${min}-${max}, got "${value}".`,
    );
  }
  return number;
}

/**
 * Parse an integer within an inclusive range.
 */
export function parseIntegerInRange(
  value: string,
  flagName: string,
  min: number,
  max: number,
): number {
  const number = parseNumberInRange(value, flagName, min, max);
  if (!Number.isInteger(number)) {
    throw new CliUsageError(`Flag ${flagName} expects an integer, got "${value}".`);
  }
  return number;
}

/**
 * Parse a positive integer (>= 1).
 */
export function parsePositiveInteger(value: string, flagName: string): number {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) {
    throw new CliUsageError(`Flag ${flagName} expects a positive integer, got "${value}".`);
  }
  return number;
}

/**
 * Parse a non-negative integer (>= 0).
 */
export function parseNonNegativeInteger(value: string, flagName: string): number {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) {
    throw new CliUsageError(`Flag ${flagName} expects a non-negative integer, got "${value}".`);
  }
  return number;
}

/**
 * Parse an odd positive integer, used for median filter window sizes.
 */
export function parseOddPositiveInteger(value: string, flagName: string): number {
  const number = parsePositiveInteger(value, flagName);
  if (number % 2 === 0) {
    throw new CliUsageError(`Flag ${flagName} expects an odd integer, got "${value}".`);
  }
  return number;
}

/**
 * Parse a connectivity value for noise removal: 4 or 8.
 */
export function parseConnectivity(value: string, flagName: string): 4 | 8 {
  const number = Number(value);
  if (number !== 4 && number !== 8) {
    throw new CliUsageError(`Flag ${flagName} expects 4 or 8, got "${value}".`);
  }
  return number;
}

/**
 * Parse a structuring element in the form "shape,radius" where shape is
 * "square", "disk", or "cross" and radius is a non-negative integer.
 */
export function parseStructuringElement(value: string, flagName: string): StructuringElement {
  const parts = value.split(",").map((part) => part.trim());

  if (parts.length !== 2) {
    throw new CliUsageError(
      `Flag ${flagName} expects a structuring element in the form "shape,radius" (shape: square|disk|cross), got "${value}".`,
    );
  }

  const [shape, radiusText] = parts;
  if (shape !== "square" && shape !== "disk" && shape !== "cross") {
    throw new CliUsageError(
      `Flag ${flagName} expects a shape of "square", "disk", or "cross", got "${shape}".`,
    );
  }

  const radius = parseNonNegativeInteger(radiusText, flagName);

  return { shape, radius };
}
