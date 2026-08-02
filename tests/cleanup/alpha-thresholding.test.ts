import { describe, expect, it } from "vitest";
import { applyAlphaThresholding } from "../../src/cleanup/alpha-thresholding.js";
import { CleanupError } from "../../src/cleanup/cleanup-errors.js";
import { createAlphaChannelData } from "./helpers.js";

describe("applyAlphaThresholding", () => {
  it("sets alpha below alphaLow to 0", () => {
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([0.04]),
    });

    const result = applyAlphaThresholding(alpha, { alphaLow: 0.05, alphaHigh: 0.95 });

    expect(result.data[0]).toBe(0);
  });

  it("sets alpha above alphaHigh to 1", () => {
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([0.96]),
    });

    const result = applyAlphaThresholding(alpha, { alphaLow: 0.05, alphaHigh: 0.95 });

    expect(result.data[0]).toBe(1);
  });

  it("preserves alpha between alphaLow and alphaHigh", () => {
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([0.5]),
    });

    const result = applyAlphaThresholding(alpha, { alphaLow: 0.05, alphaHigh: 0.95 });

    expect(result.data[0]).toBe(0.5);
  });

  it("uses strict inequalities for the threshold boundaries", () => {
    const alpha = createAlphaChannelData({
      width: 3,
      height: 1,
      data: new Float32Array([0.05, 0.5, 0.95]),
    });

    const result = applyAlphaThresholding(alpha, { alphaLow: 0.05, alphaHigh: 0.95 });

    expect(result.data[0]).toBeCloseTo(0.05, 6);
    expect(result.data[1]).toBeCloseTo(0.5, 6);
    expect(result.data[2]).toBeCloseTo(0.95, 6);
  });

  it("applies thresholding to every pixel independently", () => {
    const alpha = createAlphaChannelData({
      width: 2,
      height: 2,
      data: new Float32Array([0.01, 0.99, 0.5, 0.0]),
    });

    const result = applyAlphaThresholding(alpha, { alphaLow: 0.05, alphaHigh: 0.95 });

    expect(result.data[0]).toBe(0);
    expect(result.data[1]).toBe(1);
    expect(result.data[2]).toBe(0.5);
    expect(result.data[3]).toBe(0);
  });

  it("does not mutate the input alpha buffer", () => {
    const data = new Float32Array([0.04, 0.96, 0.5]);
    const alpha = createAlphaChannelData({
      width: 3,
      height: 1,
      data,
    });

    applyAlphaThresholding(alpha, { alphaLow: 0.05, alphaHigh: 0.95 });

    expect(alpha.data).toEqual(new Float32Array([0.04, 0.96, 0.5]));
    expect(data).toEqual(new Float32Array([0.04, 0.96, 0.5]));
  });

  it("returns a new AlphaChannelData with the same dimensions", () => {
    const alpha = createAlphaChannelData({
      width: 2,
      height: 3,
      data: new Float32Array(6),
    });

    const result = applyAlphaThresholding(alpha, { alphaLow: 0.05, alphaHigh: 0.95 });

    expect(result.width).toBe(2);
    expect(result.height).toBe(3);
    expect(result.channels).toBe(1);
    expect(result.format).toBe("alpha");
    expect(result.data).toBeInstanceOf(Float32Array);
    expect(result.data.length).toBe(6);
  });

  it("throws when alphaLow is negative", () => {
    const alpha = createAlphaChannelData({ width: 1, height: 1 });

    expect(() => applyAlphaThresholding(alpha, { alphaLow: -0.01, alphaHigh: 0.95 })).toThrow(
      CleanupError,
    );
  });

  it("throws when alphaHigh is greater than 1", () => {
    const alpha = createAlphaChannelData({ width: 1, height: 1 });

    expect(() => applyAlphaThresholding(alpha, { alphaLow: 0.05, alphaHigh: 1.01 })).toThrow(
      CleanupError,
    );
  });

  it("throws when alphaLow is greater than alphaHigh", () => {
    const alpha = createAlphaChannelData({ width: 1, height: 1 });

    expect(() => applyAlphaThresholding(alpha, { alphaLow: 0.95, alphaHigh: 0.05 })).toThrow(
      CleanupError,
    );
  });

  it("throws when alphaLow is not finite", () => {
    const alpha = createAlphaChannelData({ width: 1, height: 1 });

    expect(() => applyAlphaThresholding(alpha, { alphaLow: Number.NaN, alphaHigh: 0.95 })).toThrow(
      CleanupError,
    );
  });

  it("throws when alphaHigh is not finite", () => {
    const alpha = createAlphaChannelData({ width: 1, height: 1 });

    expect(() => applyAlphaThresholding(alpha, { alphaLow: 0.05, alphaHigh: Number.NaN })).toThrow(
      CleanupError,
    );
  });

  it("preserves geometry by clamping only at the configured thresholds", () => {
    const alpha = createAlphaChannelData({
      width: 4,
      height: 1,
      data: new Float32Array([0.049, 0.051, 0.949, 0.951]),
    });

    const result = applyAlphaThresholding(alpha, { alphaLow: 0.05, alphaHigh: 0.95 });

    expect(result.data[0]).toBe(0);
    expect(result.data[1]).toBeCloseTo(0.051, 6);
    expect(result.data[2]).toBeCloseTo(0.949, 6);
    expect(result.data[3]).toBe(1);
  });
});
