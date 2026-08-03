import { describe, expect, it } from "vitest";
import type { AlphaChannelData } from "../../src/reconstruction/index.js";
import { applyNoiseRemoval } from "../../src/cleanup/noise-removal.js";
import { CleanupError } from "../../src/cleanup/cleanup-errors.js";
import { createAlphaChannelData } from "./helpers.js";

/**
 * Layout of the 5x5 test image:
 *
 *   # = opaque (alpha = 1)
 *   . = transparent (alpha = 0)
 *
 *   . . . . .
 *   . # . . .
 *   . . . . .
 *   . . . . .
 *   . # # # .
 *
 * The single isolated pixel is a 1-pixel artifact.
 * The horizontal 3-pixel line is a 3-pixel connected region.
 */
function createIsolatedPixelImage(): AlphaChannelData {
  const data = new Float32Array(25).fill(0);
  data[1 * 5 + 1] = 1;
  data[4 * 5 + 1] = 1;
  data[4 * 5 + 2] = 1;
  data[4 * 5 + 3] = 1;
  return createAlphaChannelData({ width: 5, height: 5, data });
}

describe("applyNoiseRemoval", () => {
  it("removes isolated pixels below the artifact size", () => {
    const alpha = createIsolatedPixelImage();

    const result = applyNoiseRemoval(alpha, { maxArtifactSize: 2, connectivity: 4 });

    expect(result.data[1 * 5 + 1]).toBe(0);
  });

  it("preserves connected regions at or above the artifact size", () => {
    const alpha = createIsolatedPixelImage();

    const result = applyNoiseRemoval(alpha, { maxArtifactSize: 2, connectivity: 4 });

    expect(result.data[4 * 5 + 1]).toBe(1);
    expect(result.data[4 * 5 + 2]).toBe(1);
    expect(result.data[4 * 5 + 3]).toBe(1);
  });

  it("removes a connected region smaller than the artifact size", () => {
    const alpha = createIsolatedPixelImage();

    const result = applyNoiseRemoval(alpha, { maxArtifactSize: 4, connectivity: 4 });

    expect(result.data[4 * 5 + 1]).toBe(0);
    expect(result.data[4 * 5 + 2]).toBe(0);
    expect(result.data[4 * 5 + 3]).toBe(0);
  });

  it("uses 4-connectivity by default", () => {
    const alpha = createIsolatedPixelImage();

    const result = applyNoiseRemoval(alpha, { maxArtifactSize: 4 });

    expect(result.data[4 * 5 + 1]).toBe(0);
  });

  it("treats diagonal pixels as disconnected with 4-connectivity", () => {
    // Two diagonal pixels: (1,1) and (2,2)
    const data = new Float32Array(9).fill(0);
    data[1 * 3 + 1] = 1;
    data[2 * 3 + 2] = 1;
    const alpha = createAlphaChannelData({ width: 3, height: 3, data });

    const result = applyNoiseRemoval(alpha, { maxArtifactSize: 2, connectivity: 4 });

    expect(result.data[1 * 3 + 1]).toBe(0);
    expect(result.data[2 * 3 + 2]).toBe(0);
  });

  it("treats diagonal pixels as connected with 8-connectivity", () => {
    // Two diagonal pixels: (1,1) and (2,2)
    const data = new Float32Array(9).fill(0);
    data[1 * 3 + 1] = 1;
    data[2 * 3 + 2] = 1;
    const alpha = createAlphaChannelData({ width: 3, height: 3, data });

    const result = applyNoiseRemoval(alpha, { maxArtifactSize: 2, connectivity: 8 });

    expect(result.data[1 * 3 + 1]).toBe(1);
    expect(result.data[2 * 3 + 2]).toBe(1);
  });

  it("does not mutate the input alpha buffer", () => {
    const alpha = createIsolatedPixelImage();
    const original = new Float32Array(alpha.data);

    applyNoiseRemoval(alpha, { maxArtifactSize: 2, connectivity: 4 });

    expect(alpha.data).toEqual(original);
  });

  it("returns a new AlphaChannelData with the same dimensions", () => {
    const alpha = createIsolatedPixelImage();

    const result = applyNoiseRemoval(alpha, { maxArtifactSize: 2, connectivity: 4 });

    expect(result.width).toBe(5);
    expect(result.height).toBe(5);
    expect(result.channels).toBe(1);
    expect(result.format).toBe("alpha");
    expect(result.data).toBeInstanceOf(Float32Array);
    expect(result.data.length).toBe(25);
  });

  it("throws when maxArtifactSize is not a positive integer", () => {
    const alpha = createAlphaChannelData({ width: 1, height: 1 });

    expect(() => applyNoiseRemoval(alpha, { maxArtifactSize: 0, connectivity: 4 })).toThrow(
      CleanupError,
    );
    expect(() => applyNoiseRemoval(alpha, { maxArtifactSize: -1, connectivity: 4 })).toThrow(
      CleanupError,
    );
    expect(() => applyNoiseRemoval(alpha, { maxArtifactSize: 1.5, connectivity: 4 })).toThrow(
      CleanupError,
    );
  });

  it("throws when connectivity is not 4 or 8", () => {
    const alpha = createAlphaChannelData({ width: 1, height: 1 });

    expect(() => applyNoiseRemoval(alpha, { maxArtifactSize: 1, connectivity: 6 as 4 })).toThrow(
      CleanupError,
    );
  });

  it("preserves alpha values exactly 0 and non-0 as expected", () => {
    const data = new Float32Array(4).fill(0);
    data[0] = 0.001;
    data[3] = 0.999;
    const alpha = createAlphaChannelData({ width: 2, height: 2, data });

    const result = applyNoiseRemoval(alpha, { maxArtifactSize: 2, connectivity: 4 });

    expect(result.data[0]).toBe(0);
    expect(result.data[1]).toBe(0);
    expect(result.data[2]).toBe(0);
    expect(result.data[3]).toBe(0);
  });
});
