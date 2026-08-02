import type { AlphaChannelData } from "../reconstruction/index.js";
import { CleanupError } from "./cleanup-errors.js";
import type { Connectivity, NoiseRemovalOptions } from "./cleanup-types.js";

/**
 * Remove isolated alpha artifacts using connected-component analysis.
 *
 * Connected components of non-transparent pixels (alpha > 0) with fewer than
 * maxArtifactSize pixels are set to fully transparent. The input alpha channel
 * is not mutated.
 *
 * The default connectivity is 4. Valid values are 4 and 8.
 *
 * @param alpha - The alpha channel to clean.
 * @param options - Noise removal configuration.
 * @returns A new alpha channel with small artifacts removed.
 * @throws CleanupError when the configuration is invalid.
 */
export function applyNoiseRemoval(
  alpha: AlphaChannelData,
  options: NoiseRemovalOptions,
): AlphaChannelData {
  const { maxArtifactSize, connectivity = 4 } = options;

  validateNoiseRemovalOptions(maxArtifactSize, connectivity);
  validateAlphaChannel(alpha);

  const pixelCount = alpha.width * alpha.height;
  const output = new Float32Array(alpha.data);
  const visited = new Uint8Array(pixelCount);

  for (let pixel = 0; pixel < pixelCount; pixel++) {
    if (visited[pixel] || alpha.data[pixel] === 0) {
      continue;
    }

    const component = collectComponent(alpha, pixel, connectivity, visited);

    if (component.length < maxArtifactSize) {
      for (const index of component) {
        output[index] = 0;
      }
    }
  }

  return {
    width: alpha.width,
    height: alpha.height,
    channels: 1,
    format: "alpha",
    data: output,
  };
}

function collectComponent(
  alpha: AlphaChannelData,
  startPixel: number,
  connectivity: Connectivity,
  visited: Uint8Array,
): number[] {
  const component: number[] = [];
  const stack: number[] = [startPixel];

  const width = alpha.width;
  const height = alpha.height;
  const offsets = connectivity === 4 ? FOUR_CONNECTIVITY : EIGHT_CONNECTIVITY;

  while (stack.length > 0) {
    const pixel = stack.pop();
    if (pixel === undefined) {
      break;
    }

    if (visited[pixel] || alpha.data[pixel] === 0) {
      continue;
    }

    visited[pixel] = 1;
    component.push(pixel);

    const x = pixel % width;
    const y = Math.floor(pixel / width);

    for (const [dx, dy] of offsets) {
      const nx = x + dx;
      const ny = y + dy;

      if (nx < 0 || nx >= width || ny < 0 || ny >= height) {
        continue;
      }

      const neighbor = ny * width + nx;
      if (!visited[neighbor] && alpha.data[neighbor] > 0) {
        stack.push(neighbor);
      }
    }
  }

  return component;
}

const FOUR_CONNECTIVITY: readonly (readonly [number, number])[] = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];

const EIGHT_CONNECTIVITY: readonly (readonly [number, number])[] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

function validateNoiseRemovalOptions(maxArtifactSize: number, connectivity: Connectivity): void {
  if (!Number.isInteger(maxArtifactSize) || maxArtifactSize <= 0) {
    throw new CleanupError(`maxArtifactSize must be a positive integer, got ${maxArtifactSize}.`);
  }

  if (connectivity !== 4 && connectivity !== 8) {
    throw new CleanupError(`connectivity must be 4 or 8, got ${connectivity}.`);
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
