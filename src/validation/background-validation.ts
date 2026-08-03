import type { ImageData } from "../io/index.js";
import { srgbToLinearChannel } from "../color/srgb.js";
import { BackgroundMismatchError } from "./background-errors.js";

/**
 * Default border width in pixels for background sampling.
 *
 * The border must be wide enough to capture typical background uniformity
 * without including foreground pixels from the image interior. The value is
 * an engineering default that may be refined by future benchmarking.
 */
export const DEFAULT_BACKGROUND_BORDER_WIDTH = 4;

/**
 * Default linear RGB distance threshold for declaring a background mismatch.
 *
 * The value is an initial engineering default. It should be reviewed against
 * representative datasets before the public API is frozen in Milestone 8.6.
 */
export const DEFAULT_BACKGROUND_MISMATCH_THRESHOLD = 0.05;

/**
 * Metadata describing a background color measured from an image border.
 */
export interface MeasuredBackgroundColor {
  /** Mean linear RGB color of the sampled border pixels. */
  readonly mean: readonly [number, number, number];

  /** Per-channel variance of the sampled border pixels in linear RGB. */
  readonly variance: readonly [number, number, number];

  /** Number of border pixels that contributed to the measurement. */
  readonly sampleCount: number;

  /** Minimum sampled linear RGB channel values. */
  readonly min: readonly [number, number, number];

  /** Maximum sampled linear RGB channel values. */
  readonly max: readonly [number, number, number];
}

/**
 * Result of validating declared background colors against measured border colors.
 */
export interface BackgroundValidationResult {
  /** True when both measured colors are within the configured threshold. */
  readonly isValid: boolean;

  /** Measured background color for the first observation. */
  readonly measuredA: MeasuredBackgroundColor;

  /** Measured background color for the second observation. */
  readonly measuredB: MeasuredBackgroundColor;

  /** Linear RGB distance between the declared and measured color for A. */
  readonly distanceA: number;

  /** Linear RGB distance between the declared and measured color for B. */
  readonly distanceB: number;

  /** Threshold used to decide whether a mismatch is an error. */
  readonly threshold: number;
}

/**
 * Options for background validation.
 */
export interface BackgroundValidationOptions {
  /** First observation image in RGBA8 sRGB color space. */
  readonly imageA: ImageData;

  /** Second observation image in RGBA8 sRGB color space. */
  readonly imageB: ImageData;

  /** Declared linear RGB background color for the first observation. */
  readonly backgroundA: readonly [number, number, number];

  /** Declared linear RGB background color for the second observation. */
  readonly backgroundB: readonly [number, number, number];

  /**
   * Width of the border strip to sample, in pixels.
   *
   * Defaults to {@link DEFAULT_BACKGROUND_BORDER_WIDTH}.
   */
  readonly borderWidth?: number;

  /**
   * Maximum acceptable linear RGB distance between declared and measured
   * background colors.
   *
   * Defaults to {@link DEFAULT_BACKGROUND_MISMATCH_THRESHOLD}.
   */
  readonly threshold?: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function toLinearNormalized(channel: number): number {
  return srgbToLinearChannel(clamp(channel, 0, 255) / 255);
}

function samplePixel(
  image: ImageData,
  x: number,
  y: number,
): readonly [number, number, number] {
  const index = (y * image.width + x) * image.channels;
  return [
    toLinearNormalized(image.data[index]),
    toLinearNormalized(image.data[index + 1]),
    toLinearNormalized(image.data[index + 2]),
  ];
}

function addSample(
  accumulator: {
    sums: [number, number, number];
    squaredSums: [number, number, number];
    mins: [number, number, number];
    maxs: [number, number, number];
    count: number;
  },
  color: readonly [number, number, number],
): void {
  accumulator.sums[0] += color[0];
  accumulator.sums[1] += color[1];
  accumulator.sums[2] += color[2];

  accumulator.squaredSums[0] += color[0] * color[0];
  accumulator.squaredSums[1] += color[1] * color[1];
  accumulator.squaredSums[2] += color[2] * color[2];

  accumulator.mins[0] = Math.min(accumulator.mins[0], color[0]);
  accumulator.mins[1] = Math.min(accumulator.mins[1], color[1]);
  accumulator.mins[2] = Math.min(accumulator.mins[2], color[2]);

  accumulator.maxs[0] = Math.max(accumulator.maxs[0], color[0]);
  accumulator.maxs[1] = Math.max(accumulator.maxs[1], color[1]);
  accumulator.maxs[2] = Math.max(accumulator.maxs[2], color[2]);

  accumulator.count += 1;
}

function createAccumulator(): {
  sums: [number, number, number];
  squaredSums: [number, number, number];
  mins: [number, number, number];
  maxs: [number, number, number];
  count: number;
} {
  return {
    sums: [0, 0, 0],
    squaredSums: [0, 0, 0],
    mins: [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY],
    maxs: [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY],
    count: 0,
  };
}

function finalizeMeasurement(accumulator: ReturnType<typeof createAccumulator>): MeasuredBackgroundColor {
  const count = accumulator.count;

  if (count === 0) {
    return {
      mean: [0, 0, 0],
      variance: [0, 0, 0],
      sampleCount: 0,
      min: [0, 0, 0],
      max: [0, 0, 0],
    };
  }

  const mean: [number, number, number] = [
    accumulator.sums[0] / count,
    accumulator.sums[1] / count,
    accumulator.sums[2] / count,
  ];

  const variance: [number, number, number] = [
    Math.max(0, accumulator.squaredSums[0] / count - mean[0] * mean[0]),
    Math.max(0, accumulator.squaredSums[1] / count - mean[1] * mean[1]),
    Math.max(0, accumulator.squaredSums[2] / count - mean[2] * mean[2]),
  ];

  return {
    mean,
    variance,
    sampleCount: count,
    min: accumulator.mins,
    max: accumulator.maxs,
  };
}

/**
 * Measure the background color of an image by sampling its border pixels.
 *
 * Samples the perimeter of the image to a configurable depth and returns the
 * mean linear RGB color plus variance, sample count, and min/max sampled
 * values. The measurement is deterministic and does not modify the input.
 *
 * @param image - The RGBA8 image to measure.
 * @param borderWidth - Number of pixels to sample from each edge. Defaults to
 *   {@link DEFAULT_BACKGROUND_BORDER_WIDTH}.
 * @returns Measured background color metadata.
 */
export function measureBackgroundColor(
  image: ImageData,
  borderWidth: number = DEFAULT_BACKGROUND_BORDER_WIDTH,
): MeasuredBackgroundColor {
  const width = image.width;
  const height = image.height;
  const clampedBorderWidth = Math.max(1, Math.floor(borderWidth));
  const effectiveWidth = Math.max(1, Math.min(clampedBorderWidth, Math.floor(width / 2)));
  const effectiveHeight = Math.max(1, Math.min(clampedBorderWidth, Math.floor(height / 2)));

  const accumulator = createAccumulator();

  // When the requested border consumes the entire image height, the whole
  // image is treated as the border and each pixel is sampled exactly once.
  if (effectiveHeight * 2 >= height) {
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        addSample(accumulator, samplePixel(image, x, y));
      }
    }
    return finalizeMeasurement(accumulator);
  }

  // Top and bottom rows.
  for (let y = 0; y < effectiveHeight; y += 1) {
    for (let x = 0; x < width; x += 1) {
      addSample(accumulator, samplePixel(image, x, y));
      addSample(accumulator, samplePixel(image, x, height - 1 - y));
    }
  }

  // Left and right columns, excluding the corners already covered above.
  for (let y = effectiveHeight; y < height - effectiveHeight; y += 1) {
    for (let x = 0; x < effectiveWidth; x += 1) {
      addSample(accumulator, samplePixel(image, x, y));
      addSample(accumulator, samplePixel(image, width - 1 - x, y));
    }
  }

  return finalizeMeasurement(accumulator);
}

function linearRgbDistance(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Validate that the declared background colors match the measured border colors.
 *
 * Compares the caller-provided linear RGB background colors against the mean
 * linear RGB colors measured from the image borders. If the linear RGB distance
 * for either observation exceeds the configured threshold, the function returns
 * a result with `isValid: false`.
 *
 * The function does not modify the input images and does not infer or replace
 * background colors. It only reports whether the declared values are consistent
 * with the image content.
 *
 * @param options - Images, declared colors, and validation parameters.
 * @returns Structured validation result.
 */
export function validateBackgroundColors(
  options: BackgroundValidationOptions,
): BackgroundValidationResult {
  const borderWidth = options.borderWidth ?? DEFAULT_BACKGROUND_BORDER_WIDTH;
  const threshold = options.threshold ?? DEFAULT_BACKGROUND_MISMATCH_THRESHOLD;

  const measuredA = measureBackgroundColor(options.imageA, borderWidth);
  const measuredB = measureBackgroundColor(options.imageB, borderWidth);

  const distanceA = linearRgbDistance(measuredA.mean, options.backgroundA);
  const distanceB = linearRgbDistance(measuredB.mean, options.backgroundB);

  return {
    isValid: distanceA <= threshold && distanceB <= threshold,
    measuredA,
    measuredB,
    distanceA,
    distanceB,
    threshold,
  };
}

/**
 * Assert that declared background colors are consistent with measured border colors.
 *
 * Runs the same measurement as {@link validateBackgroundColors} and throws a
 * {@link BackgroundMismatchError} when either observation exceeds the
 * threshold.
 *
 * @param options - Images, declared colors, and validation parameters.
 * @throws {BackgroundMismatchError} when a mismatch is detected.
 */
export function assertBackgroundColorsValid(options: BackgroundValidationOptions): void {
  const result = validateBackgroundColors(options);

  if (result.isValid) {
    return;
  }

  throw new BackgroundMismatchError(
    "Declared background colors do not match the measured border colors. " +
      "AI-generated images often use backgrounds that differ from the requested colors. " +
      "Verify the declared background colors or measure them from the image borders.",
    {
      context: {
        backgroundA: options.backgroundA,
        backgroundB: options.backgroundB,
        measuredA: result.measuredA,
        measuredB: result.measuredB,
        distanceA: result.distanceA,
        distanceB: result.distanceB,
        threshold: result.threshold,
        pathA: options.imageA.path,
        pathB: options.imageB.path,
      },
    },
  );
}
