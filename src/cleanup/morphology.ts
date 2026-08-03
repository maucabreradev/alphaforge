import type { AlphaChannelData } from "../reconstruction/index.js";
import { CleanupError } from "./cleanup-errors.js";
import type { StructuringElementOptions, StructuringElementShape } from "./cleanup-types.js";

/**
 * Apply morphological opening (erosion followed by dilation).
 *
 * Opening removes small protrusions from the foreground shape while preserving
 * larger structures. The input alpha channel is not mutated.
 *
 * @param alpha - The alpha channel to open.
 * @param options - Structuring element configuration.
 * @returns A new alpha channel after opening.
 * @throws CleanupError when the configuration is invalid.
 */
export function applyMorphologicalOpening(
  alpha: AlphaChannelData,
  options: StructuringElementOptions,
): AlphaChannelData {
  validateStructuringElementOptions(options);
  validateAlphaChannel(alpha);

  const element = buildStructuringElement(options.shape, options.radius);
  const eroded = applyErosion(alpha, element);
  return applyDilation(eroded, element);
}

/**
 * Apply morphological closing (dilation followed by erosion).
 *
 * Closing fills small holes in the foreground shape while preserving larger
 * structures. The input alpha channel is not mutated.
 *
 * @param alpha - The alpha channel to close.
 * @param options - Structuring element configuration.
 * @returns A new alpha channel after closing.
 * @throws CleanupError when the configuration is invalid.
 */
export function applyMorphologicalClosing(
  alpha: AlphaChannelData,
  options: StructuringElementOptions,
): AlphaChannelData {
  validateStructuringElementOptions(options);
  validateAlphaChannel(alpha);

  const element = buildStructuringElement(options.shape, options.radius);
  const dilated = applyDilation(alpha, element);
  return applyErosion(dilated, element);
}

/**
 * Apply grayscale erosion: each output pixel is the minimum alpha value under
 * the structuring element.
 */
function applyErosion(
  alpha: AlphaChannelData,
  element: readonly (readonly [number, number])[],
): AlphaChannelData {
  return applyMorphology(alpha, element, Number.POSITIVE_INFINITY, Math.min);
}

/**
 * Apply grayscale dilation: each output pixel is the maximum alpha value under
 * the structuring element.
 */
function applyDilation(
  alpha: AlphaChannelData,
  element: readonly (readonly [number, number])[],
): AlphaChannelData {
  return applyMorphology(alpha, element, Number.NEGATIVE_INFINITY, Math.max);
}

function applyMorphology(
  alpha: AlphaChannelData,
  element: readonly (readonly [number, number])[],
  identity: number,
  combine: (a: number, b: number) => number,
): AlphaChannelData {
  const { width, height } = alpha;
  const pixelCount = width * height;
  const output = new Float32Array(pixelCount);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let value = identity;
      for (const [dx, dy] of element) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) {
          continue;
        }
        value = combine(value, alpha.data[ny * width + nx]);
      }
      output[y * width + x] = value;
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

function buildStructuringElement(
  shape: StructuringElementShape,
  radius: number,
): readonly (readonly [number, number])[] {
  const offsets: [number, number][] = [];

  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (matchesShape(shape, dx, dy, radius)) {
        offsets.push([dx, dy]);
      }
    }
  }

  return offsets;
}

function matchesShape(
  shape: StructuringElementShape,
  dx: number,
  dy: number,
  radius: number,
): boolean {
  switch (shape) {
    case "square":
      return Math.abs(dx) <= radius && Math.abs(dy) <= radius;
    case "disk":
      return dx * dx + dy * dy <= radius * radius;
    case "cross":
      return dx === 0 || dy === 0;
    default:
      return false;
  }
}

function validateStructuringElementOptions(options: StructuringElementOptions): void {
  if (!["square", "disk", "cross"].includes(options.shape)) {
    throw new CleanupError(`Unsupported structuring element shape: ${options.shape}.`);
  }

  if (!Number.isInteger(options.radius) || options.radius < 0) {
    throw new CleanupError(
      `Structuring element radius must be a non-negative integer, got ${options.radius}.`,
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
