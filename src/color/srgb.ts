/**
 * Convert a single normalized sRGB channel value to linear RGB.
 *
 * Implements the IEC 61966-2-1 sRGB transfer function.
 *
 * @param value - Normalized sRGB channel value in the range [0, 1].
 * @returns Normalized linear RGB channel value in the range [0, 1].
 */
export function srgbToLinearChannel(value: number): number {
  if (value <= 0.04045) {
    return value / 12.92;
  }

  return ((value + 0.055) / 1.055) ** 2.4;
}

/**
 * Convert a single normalized linear RGB channel value to sRGB.
 *
 * Implements the inverse IEC 61966-2-1 sRGB transfer function.
 *
 * @param value - Normalized linear RGB channel value in the range [0, 1].
 * @returns Normalized sRGB channel value in the range [0, 1].
 */
export function linearToSrgbChannel(value: number): number {
  if (value <= 0.0031308) {
    return value * 12.92;
  }

  return 1.055 * value ** (1 / 2.4) - 0.055;
}
