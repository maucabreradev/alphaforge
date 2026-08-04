/**
 * @module
 *
 * AlphaForge public API adapter for the benchmark runner.
 *
 * This is the ONLY benchmark runner module that imports from the public
 * package boundary (`dist/index.js`). Every other runner module reaches the
 * AlphaForge public API through this adapter, so the set of public functions
 * the benchmark framework relies on is explicit and auditable in one place.
 *
 * The adapter never imports from `src/`, `validation/`, `scripts/`, or the
 * fixture generators. It only re-exposes the frozen public API functions the
 * runner needs: image loading, linear RGB conversion, the reconstruction
 * pipeline, and the library version.
 */

import { VERSION, loadImage, reconstructPipeline, srgbToLinear } from "../../dist/index.js";

/**
 * AlphaForge library version reported in the benchmark report execution block.
 *
 * @type {string}
 */
export const alphaforgeVersion = VERSION;

/**
 * Load and decode an image file into the public RGBA8 representation.
 *
 * @param {string} path - Absolute path to the image file.
 * @returns {Promise<import("../../dist/index.js").ImageData>}
 */
export async function loadObservation(path) {
  return loadImage(path);
}

/**
 * Convert an RGBA8 image to linear RGB color space.
 *
 * @param {import("../../dist/index.js").ImageData} image
 * @returns {import("../../dist/index.js").LinearImageData}
 */
export function toLinearRgb(image) {
  return srgbToLinear(image);
}

/**
 * Run the frozen reconstruction pipeline over a pair of observations.
 *
 * @param {{
 *   observationAPath: string;
 *   observationBPath: string;
 *   backgroundA: readonly [number, number, number];
 *   backgroundB: readonly [number, number, number];
 *   cleanup?: Record<string, unknown>;
 *   trim?: Record<string, unknown>;
 * }} options
 * @returns {Promise<import("../../dist/index.js").ReconstructPipelineResult>}
 */
export async function runReconstructionPipeline(options) {
  return reconstructPipeline(options);
}
