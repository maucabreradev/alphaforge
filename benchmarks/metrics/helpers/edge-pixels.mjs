/**
 * @module
 *
 * Deterministic edge pixel detection for benchmark metrics.
 *
 * A pixel is an edge pixel when its alpha value differs from any of its
 * 4-connected neighbors by more than a tolerance. The default tolerance is
 * 1/255, the quantization step of 8-bit alpha channels: adjacent pixels that
 * differ only by quantization are not edges, while real alpha transitions
 * are.
 *
 * Metrics must define edge and halo regions from the ground-truth expected
 * alpha, never from the reconstructed alpha.
 */

import { sum } from "./stats.mjs";
import { assertAlphaChannelData } from "./validate-inputs.mjs";

/**
 * Default edge detection tolerance, justified by 8-bit alpha quantization.
 */
export const DEFAULT_EDGE_TOLERANCE = 1 / 255;

/**
 * Detect edge pixels of an alpha channel using 4-connectivity.
 *
 * @param {object} alpha - The alpha channel to scan.
 * @param {{ tolerance?: number }} [options]
 * @returns {Uint8Array} A mask of width * height values: 1 for edge pixels,
 *   0 otherwise.
 * @throws {TypeError} When the alpha channel is invalid.
 * @throws {RangeError} When the tolerance is not a finite non-negative number.
 */
export function detectEdgePixels(alpha, options = {}) {
  const tolerance = options.tolerance ?? DEFAULT_EDGE_TOLERANCE;
  if (!Number.isFinite(tolerance) || tolerance < 0) {
    throw new RangeError("Edge detection tolerance must be a finite non-negative number.");
  }

  assertAlphaChannelData(alpha, "alpha");

  const width = alpha.width;
  const height = alpha.height;
  const mask = new Uint8Array(width * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      const value = alpha.data[index];
      let isEdge = false;

      if (x > 0 && Math.abs(value - alpha.data[index - 1]) > tolerance) {
        isEdge = true;
      } else if (x < width - 1 && Math.abs(value - alpha.data[index + 1]) > tolerance) {
        isEdge = true;
      } else if (y > 0 && Math.abs(value - alpha.data[index - width]) > tolerance) {
        isEdge = true;
      } else if (y < height - 1 && Math.abs(value - alpha.data[index + width]) > tolerance) {
        isEdge = true;
      }

      mask[index] = isEdge ? 1 : 0;
    }
  }

  return mask;
}

/**
 * Count the edge pixels in a mask produced by `detectEdgePixels`.
 *
 * @param {Uint8Array} mask
 * @returns {number} The number of pixels with value 1.
 */
export function countEdgePixels(mask) {
  return sum(mask);
}
