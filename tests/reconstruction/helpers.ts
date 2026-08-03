import { createLinearImageData } from "../color/test-linear-image.js";
import type { LinearImageData } from "../../src/color/index.js";
export { createSeededRandom } from "../utils/random.js";

/**
 * Compose a single linear RGB observation from a foreground, per-pixel alpha,
 * and a uniform background.
 *
 * Implements the Porter-Duff "over" operator for each pixel:
 *
 *   C = α * F + (1 - α) * B
 *
 * The returned image has four channels (linear RGBA). The alpha channel is
 * set to 1.0 because the alpha reconstruction algorithm reads only the RGB
 * channels.
 */
export function composeObservation(options: {
  width: number;
  height: number;
  foreground: (pixel: number) => readonly [number, number, number];
  alpha: (pixel: number) => number;
  background: readonly [number, number, number];
}): LinearImageData {
  const { width, height, foreground, alpha, background } = options;
  const pixelCount = width * height;
  const data = new Float32Array(pixelCount * 4);

  for (let pixel = 0; pixel < pixelCount; pixel++) {
    const alphaValue = alpha(pixel);
    const [red, green, blue] = foreground(pixel);
    const oneMinusAlpha = 1 - alphaValue;
    const offset = pixel * 4;

    data[offset] = alphaValue * red + oneMinusAlpha * background[0];
    data[offset + 1] = alphaValue * green + oneMinusAlpha * background[1];
    data[offset + 2] = alphaValue * blue + oneMinusAlpha * background[2];
    data[offset + 3] = 1;
  }

  return createLinearImageData({ width, height, data });
}

/**
 * Create a foreground function that returns the same color for every pixel.
 */
export function constantForeground(
  color: readonly [number, number, number],
): () => readonly [number, number, number] {
  return () => color;
}

/**
 * Create an alpha function that returns the same value for every pixel.
 */
export function constantAlpha(value: number): () => number {
  return () => value;
}

