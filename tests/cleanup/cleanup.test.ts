import { describe, expect, it } from "vitest";
import { cleanup } from "../../src/cleanup/cleanup.js";
import { CleanupError } from "../../src/cleanup/cleanup-errors.js";
import { createAlphaChannelData, createForegroundImageData } from "./helpers.js";

describe("cleanup", () => {
  it("returns an unchanged alpha channel when no stages are configured", () => {
    const alpha = createAlphaChannelData({
      width: 2,
      height: 2,
      data: new Float32Array([0.1, 0.5, 0.9, 0.0]),
    });

    const result = cleanup({ alpha });

    expect(result.alpha.data).toEqual(alpha.data);
    expect(result.alpha.width).toBe(2);
    expect(result.alpha.height).toBe(2);
  });

  it("applies alpha thresholding when configured", () => {
    const alpha = createAlphaChannelData({
      width: 2,
      height: 2,
      data: new Float32Array([0.01, 0.5, 0.99, 0.0]),
    });

    const result = cleanup({
      alpha,
      threshold: { alphaLow: 0.05, alphaHigh: 0.95 },
    });

    expect(result.alpha.data[0]).toBe(0);
    expect(result.alpha.data[1]).toBe(0.5);
    expect(result.alpha.data[2]).toBe(1);
    expect(result.alpha.data[3]).toBe(0);
  });

  it("applies noise removal when configured", () => {
    const data = new Float32Array(9).fill(0);
    data[1 * 3 + 1] = 1;
    const alpha = createAlphaChannelData({ width: 3, height: 3, data });

    const result = cleanup({
      alpha,
      noiseRemoval: { maxArtifactSize: 2, connectivity: 4 },
    });

    expect(result.alpha.data[1 * 3 + 1]).toBe(0);
  });

  it("applies morphological opening when configured", () => {
    const data = new Float32Array([0, 1, 0, 0, 0]);
    const alpha = createAlphaChannelData({ width: 5, height: 1, data });

    const result = cleanup({
      alpha,
      morphology: { opening: { shape: "square", radius: 1 } },
    });

    expect(result.alpha.data).toEqual(new Float32Array([0, 0, 0, 0, 0]));
  });

  it("applies morphological closing when configured", () => {
    const data = new Float32Array([1, 1, 0, 1, 1]);
    const alpha = createAlphaChannelData({ width: 5, height: 1, data });

    const result = cleanup({
      alpha,
      morphology: { closing: { shape: "square", radius: 1 } },
    });

    expect(result.alpha.data).toEqual(new Float32Array([1, 1, 1, 1, 1]));
  });

  it("runs stages in the fixed order: threshold, noise removal, morphology", () => {
    // 3x3 image: one small isolated pixel above threshold, one small hole below threshold
    const data = new Float32Array(9).fill(0);
    data[0] = 0.99;
    data[1] = 0.02;
    data[2] = 0.99;
    const alpha = createAlphaChannelData({ width: 3, height: 3, data });

    const result = cleanup({
      alpha,
      threshold: { alphaLow: 0.05, alphaHigh: 0.95 },
      noiseRemoval: { maxArtifactSize: 2, connectivity: 4 },
      morphology: { closing: { shape: "square", radius: 1 } },
    });

    // Threshold: 0.02 -> 0, 0.99 -> 1
    // After threshold: [1,0,1, 0,0,0, 0,0,0]
    // Noise removal: remove isolated 1s -> [0,0,0, 0,0,0, 0,0,0]
    // Closing: unchanged
    expect(result.alpha.data).toEqual(new Float32Array(9).fill(0));
  });

  it("does not mutate the input alpha buffer", () => {
    const data = new Float32Array([0.01, 0.5, 0.99, 0.0]);
    const alpha = createAlphaChannelData({ width: 2, height: 2, data });
    const original = new Float32Array(alpha.data);

    cleanup({
      alpha,
      threshold: { alphaLow: 0.05, alphaHigh: 0.95 },
    });

    expect(alpha.data).toEqual(original);
  });

  it("passes the foreground image through unchanged", () => {
    const alpha = createAlphaChannelData({
      width: 2,
      height: 2,
      data: new Float32Array([0.01, 0.5, 0.99, 0.0]),
    });
    const foreground = createForegroundImageData({
      width: 2,
      height: 2,
      data: new Float32Array([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 0.95, 0.85]),
    });
    const originalForeground = new Float32Array(foreground.data);

    const result = cleanup({
      alpha,
      foreground,
      threshold: { alphaLow: 0.05, alphaHigh: 0.95 },
    });

    expect(result.foreground).toBeDefined();
    expect(result.foreground!.data).toEqual(originalForeground);
    expect(result.foreground!.width).toBe(2);
    expect(result.foreground!.height).toBe(2);
  });

  it("throws when alpha and foreground dimensions do not match", () => {
    const alpha = createAlphaChannelData({ width: 2, height: 2 });
    const foreground = createForegroundImageData({ width: 3, height: 2 });

    expect(() =>
      cleanup({
        alpha,
        foreground,
      }),
    ).toThrow(CleanupError);
  });

  it("throws when the alpha channel contains values outside [0, 1]", () => {
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([1.5]),
    });

    expect(() => cleanup({ alpha })).toThrow(CleanupError);
  });

  it("throws when the alpha channel contains non-finite values", () => {
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([Number.NaN]),
    });

    expect(() => cleanup({ alpha })).toThrow(CleanupError);
  });

  it("throws when the foreground image has invalid dimensions", () => {
    const alpha = createAlphaChannelData({ width: 2, height: 2 });
    const foreground = {
      width: 2,
      height: 2,
      channels: 3,
      format: "linear-rgb" as const,
      data: new Float32Array(11),
    };

    expect(() => cleanup({ alpha, foreground })).toThrow(CleanupError);
  });

  it("throws when the foreground image contains values outside [0, 1]", () => {
    const alpha = createAlphaChannelData({ width: 2, height: 2 });
    const foreground = createForegroundImageData({
      width: 2,
      height: 2,
      data: new Float32Array([1.1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    });

    expect(() => cleanup({ alpha, foreground })).toThrow(CleanupError);
  });

  it("throws when the foreground image contains non-finite values", () => {
    const alpha = createAlphaChannelData({ width: 2, height: 2 });
    const foreground = createForegroundImageData({
      width: 2,
      height: 2,
      data: new Float32Array([Number.NaN, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    });

    expect(() => cleanup({ alpha, foreground })).toThrow(CleanupError);
  });

  it("returns a new alpha channel even when no stages are configured", () => {
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([0.5]),
    });

    const result = cleanup({ alpha });

    expect(result.alpha.data).not.toBe(alpha.data);
  });
});
