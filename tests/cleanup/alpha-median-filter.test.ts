import { describe, expect, it } from "vitest";
import { applyAlphaMedianFilter } from "../../src/cleanup/alpha-median-filter.js";
import { createAlphaChannelData } from "./helpers.js";

describe("applyAlphaMedianFilter", () => {
  it("leaves a uniform alpha channel unchanged", () => {
    const data = new Float32Array(16).fill(0.5);
    const alpha = createAlphaChannelData({ width: 4, height: 4, data });

    const result = applyAlphaMedianFilter(alpha, { windowSize: 3 });

    expect(result.data).toEqual(data);
  });

  it("removes a single-pixel noise spike", () => {
    const data = new Float32Array(9).fill(0);
    data[4] = 1; // center pixel is noise

    const alpha = createAlphaChannelData({ width: 3, height: 3, data });
    const result = applyAlphaMedianFilter(alpha, { windowSize: 3 });

    expect(result.data[4]).toBe(0);
  });

  it("fills a single-pixel hole", () => {
    const data = new Float32Array(9).fill(1);
    data[4] = 0; // center pixel is a hole

    const alpha = createAlphaChannelData({ width: 3, height: 3, data });
    const result = applyAlphaMedianFilter(alpha, { windowSize: 3 });

    expect(result.data[4]).toBe(1);
  });

  it("preserves a three-pixel-wide opaque stripe", () => {
    const width = 9;
    const height = 9;
    const data = new Float32Array(width * height).fill(0);

    // Three-pixel-wide vertical stripe in the center.
    for (let y = 3; y < 6; y += 1) {
      for (let x = 4; x < 7; x += 1) {
        data[y * width + x] = 1;
      }
    }

    const alpha = createAlphaChannelData({ width, height, data });
    const result = applyAlphaMedianFilter(alpha, { windowSize: 3 });

    // The interior of the stripe should remain opaque.
    expect(result.data[5 + 4 * width]).toBe(1);
    expect(result.data[5 + 5 * width]).toBe(1);

    // The stripe edges are partially affected but the structure is preserved.
    expect(result.data[4 + 4 * width]).toBe(1);
    expect(result.data[6 + 4 * width]).toBe(1);
  });

  it("replicates edges when the window extends outside the image", () => {
    const data = new Float32Array(4).fill(0);
    data[0] = 1; // top-left corner

    const alpha = createAlphaChannelData({ width: 2, height: 2, data });
    const result = applyAlphaMedianFilter(alpha, { windowSize: 3 });

    // The 2x2 image with a single corner spike replicated to fill the window.
    // Window values are [1, 0, 0, 0] with replication, sorted [0,0,0,1,...
    // Actually all four pixels are replicated to fill the 3x3 window.
    // Values: [1,0,0,0,1,0,0,0,0] sorted -> [0,0,0,0,0,0,0,1,1], median = 0.
    expect(result.data[0]).toBe(0);
  });

  it("does not mutate the input alpha channel", () => {
    const data = new Float32Array([0, 0, 0, 0, 1, 0, 0, 0, 0]);
    const alpha = createAlphaChannelData({ width: 3, height: 3, data });
    const original = new Float32Array(alpha.data);

    applyAlphaMedianFilter(alpha, { windowSize: 3 });

    expect(alpha.data).toEqual(original);
  });

  it("throws for an even window size", () => {
    const alpha = createAlphaChannelData({ width: 3, height: 3 });

    expect(() => applyAlphaMedianFilter(alpha, { windowSize: 2 })).toThrow(
      "alphaMedianFilter windowSize must be an odd integer",
    );
  });

  it("throws for a non-positive window size", () => {
    const alpha = createAlphaChannelData({ width: 3, height: 3 });

    expect(() => applyAlphaMedianFilter(alpha, { windowSize: 0 })).toThrow(
      "alphaMedianFilter windowSize must be a positive odd integer",
    );
  });

  it("throws for a non-integer window size", () => {
    const alpha = createAlphaChannelData({ width: 3, height: 3 });

    expect(() => applyAlphaMedianFilter(alpha, { windowSize: 3.5 })).toThrow(
      "alphaMedianFilter windowSize must be a positive odd integer",
    );
  });

  it("throws for an invalid alpha channel", () => {
    const alpha = createAlphaChannelData({ width: 3, height: 3 });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const invalid = { ...alpha, format: "invalid" as any };

    expect(() => applyAlphaMedianFilter(invalid, { windowSize: 3 })).toThrow(
      'Alpha channel must have format "alpha"',
    );
  });
});
