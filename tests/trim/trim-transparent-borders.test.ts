import { describe, expect, it } from "vitest";
import {
  DEFAULT_TRIM_ALPHA_THRESHOLD,
  trimTransparentBorders,
  TrimError,
} from "../../src/trim/index.js";
import { createAlphaChannelData, createForegroundImageData } from "../cleanup/helpers.js";

describe("trimTransparentBorders", () => {
  it("removes large transparent margins and returns exact bounding box", () => {
    const width = 5;
    const height = 5;
    const alphaData = new Float32Array(width * height).fill(0);
    const foregroundData = new Float32Array(width * height * 3).fill(0);

    alphaData[7] = 1;
    foregroundData[21] = 0.25;
    foregroundData[22] = 0.5;
    foregroundData[23] = 0.75;

    const alpha = createAlphaChannelData({ width, height, data: alphaData });
    const foreground = createForegroundImageData({
      width,
      height,
      data: foregroundData,
    });

    const result = trimTransparentBorders({ alpha, foreground });

    expect(result.alpha.width).toBe(1);
    expect(result.alpha.height).toBe(1);
    expect(result.alpha.data).toEqual(new Float32Array([1]));
    expect(result.foreground.width).toBe(1);
    expect(result.foreground.height).toBe(1);
    expect(result.foreground.data).toEqual(new Float32Array([0.25, 0.5, 0.75]));
    expect(result.crop).toEqual({ x: 2, y: 1, width: 1, height: 1 });
  });

  it("keeps a single visible pixel as a 1x1 image", () => {
    const width = 3;
    const height = 3;
    const alphaData = new Float32Array(width * height).fill(0);
    const foregroundData = new Float32Array(width * height * 3).fill(0);

    alphaData[4] = 1;
    foregroundData[12] = 1;
    foregroundData[13] = 0;
    foregroundData[14] = 0;

    const alpha = createAlphaChannelData({ width, height, data: alphaData });
    const foreground = createForegroundImageData({
      width,
      height,
      data: foregroundData,
    });

    const result = trimTransparentBorders({ alpha, foreground });

    expect(result.alpha.width).toBe(1);
    expect(result.alpha.height).toBe(1);
    expect(result.alpha.data).toEqual(new Float32Array([1]));
    expect(result.foreground.data).toEqual(new Float32Array([1, 0, 0]));
    expect(result.crop).toEqual({ x: 1, y: 1, width: 1, height: 1 });
  });

  it("does not crop when an object touches the image borders", () => {
    const width = 4;
    const height = 4;
    const alphaData = new Float32Array(width * height).fill(0);
    const foregroundData = new Float32Array(width * height * 3).fill(0);

    for (let x = 0; x < width; x++) {
      alphaData[x] = 1;
      foregroundData[x * 3] = 0.1;
      foregroundData[x * 3 + 1] = 0.2;
      foregroundData[x * 3 + 2] = 0.3;
    }

    for (let y = 0; y < height; y++) {
      alphaData[y * width + (width - 1)] = 1;
      foregroundData[(y * width + (width - 1)) * 3] = 0.4;
      foregroundData[(y * width + (width - 1)) * 3 + 1] = 0.5;
      foregroundData[(y * width + (width - 1)) * 3 + 2] = 0.6;
    }

    const alpha = createAlphaChannelData({ width, height, data: alphaData });
    const foreground = createForegroundImageData({
      width,
      height,
      data: foregroundData,
    });

    const result = trimTransparentBorders({ alpha, foreground });

    expect(result.alpha.width).toBe(width);
    expect(result.alpha.height).toBe(height);
    expect(result.crop).toEqual({ x: 0, y: 0, width, height });
    expect(result.alpha.data).toEqual(alphaData);
    expect(result.foreground.data).toEqual(foregroundData);
  });

  it("preserves semi-transparent edge pixels by default", () => {
    const width = 5;
    const height = 5;
    const alphaData = new Float32Array(width * height).fill(0);
    const foregroundData = new Float32Array(width * height * 3).fill(0);

    alphaData[6] = DEFAULT_TRIM_ALPHA_THRESHOLD * 2;
    alphaData[7] = DEFAULT_TRIM_ALPHA_THRESHOLD * 3;
    foregroundData[18] = 0.1;
    foregroundData[19] = 0.2;
    foregroundData[20] = 0.3;
    foregroundData[21] = 0.4;
    foregroundData[22] = 0.5;
    foregroundData[23] = 0.6;

    const alpha = createAlphaChannelData({ width, height, data: alphaData });
    const foreground = createForegroundImageData({
      width,
      height,
      data: foregroundData,
    });

    const result = trimTransparentBorders({ alpha, foreground });

    expect(result.alpha.width).toBe(2);
    expect(result.alpha.height).toBe(1);
    expect(result.alpha.data).toEqual(new Float32Array([alphaData[6], alphaData[7]]));
    expect(result.foreground.data).toEqual(
      new Float32Array([
        foregroundData[18],
        foregroundData[19],
        foregroundData[20],
        foregroundData[21],
        foregroundData[22],
        foregroundData[23],
      ]),
    );
  });

  it("allows alphaThreshold: 0 for exact transparent border detection", () => {
    const width = 3;
    const height = 3;
    const alphaData = new Float32Array(width * height).fill(0);
    const foregroundData = new Float32Array(width * height * 3).fill(0);

    alphaData[4] = 0.001;
    foregroundData[12] = 0.5;
    foregroundData[13] = 0.6;
    foregroundData[14] = 0.7;

    const alpha = createAlphaChannelData({ width, height, data: alphaData });
    const foreground = createForegroundImageData({
      width,
      height,
      data: foregroundData,
    });

    const result = trimTransparentBorders({ alpha, foreground, alphaThreshold: 0 });

    expect(result.alpha.width).toBe(1);
    expect(result.alpha.height).toBe(1);
    expect(result.alpha.data[0]).toBe(alphaData[4]);
    expect(result.foreground.data).toEqual(new Float32Array([0.5, 0.6, 0.7]));
  });

  it("treats pixels with alpha <= alphaThreshold as transparent", () => {
    const width = 3;
    const height = 3;
    const alphaData = new Float32Array(width * height).fill(0);
    const foregroundData = new Float32Array(width * height * 3).fill(0);

    alphaData[4] = 0.15;
    foregroundData[12] = 0.5;
    foregroundData[13] = 0.6;
    foregroundData[14] = 0.7;

    const alpha = createAlphaChannelData({ width, height, data: alphaData });
    const foreground = createForegroundImageData({
      width,
      height,
      data: foregroundData,
    });

    const result = trimTransparentBorders({
      alpha,
      foreground,
      alphaThreshold: 0.1,
    });

    expect(result.alpha.width).toBe(1);
    expect(result.alpha.height).toBe(1);
    expect(result.alpha.data[0]).toBe(alphaData[4]);
  });

  it("throws a TrimError for a fully transparent image", () => {
    const width = 4;
    const height = 4;
    const alpha = createAlphaChannelData({ width, height });
    const foreground = createForegroundImageData({ width, height });

    expect(() => trimTransparentBorders({ alpha, foreground })).toThrow(TrimError);
    expect(() => trimTransparentBorders({ alpha, foreground })).toThrow(/no visible pixels/i);
  });

  it("throws a TrimError when foreground and alpha dimensions do not match", () => {
    const alpha = createAlphaChannelData({ width: 2, height: 2 });
    const foreground = createForegroundImageData({ width: 3, height: 2 });

    expect(() => trimTransparentBorders({ alpha, foreground })).toThrow(TrimError);
  });

  it("throws a TrimError for an invalid alphaThreshold", () => {
    const alpha = createAlphaChannelData({ width: 2, height: 2 });
    const foreground = createForegroundImageData({ width: 2, height: 2 });

    expect(() => trimTransparentBorders({ alpha, foreground, alphaThreshold: -0.1 })).toThrow(
      TrimError,
    );
    expect(() => trimTransparentBorders({ alpha, foreground, alphaThreshold: 1.1 })).toThrow(
      TrimError,
    );
    expect(() =>
      trimTransparentBorders({
        alpha,
        foreground,
        alphaThreshold: Number.NaN,
      }),
    ).toThrow(TrimError);
  });

  it("throws a TrimError when alpha contains NaN", () => {
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([Number.NaN]),
    });
    const foreground = createForegroundImageData({ width: 1, height: 1 });

    expect(() => trimTransparentBorders({ alpha, foreground })).toThrow(TrimError);
  });

  it("throws a TrimError when alpha contains a value outside [0, 1]", () => {
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([1.5]),
    });
    const foreground = createForegroundImageData({ width: 1, height: 1 });

    expect(() => trimTransparentBorders({ alpha, foreground })).toThrow(TrimError);
  });

  it("throws a TrimError when foreground contains NaN", () => {
    const alpha = createAlphaChannelData({ width: 1, height: 1 });
    const foreground = createForegroundImageData({
      width: 1,
      height: 1,
      data: new Float32Array([Number.NaN, 0, 0]),
    });

    expect(() => trimTransparentBorders({ alpha, foreground })).toThrow(TrimError);
  });

  it("throws a TrimError when foreground contains a value outside [0, 1]", () => {
    const alpha = createAlphaChannelData({ width: 1, height: 1 });
    const foreground = createForegroundImageData({
      width: 1,
      height: 1,
      data: new Float32Array([1.5, 0, 0]),
    });

    expect(() => trimTransparentBorders({ alpha, foreground })).toThrow(TrimError);
  });

  it("does not mutate the input buffers", () => {
    const width = 3;
    const height = 3;
    const alphaData = new Float32Array(width * height).fill(0);
    alphaData[4] = 1;
    const foregroundData = new Float32Array(width * height * 3).fill(0);
    foregroundData[12] = 0.8;
    foregroundData[13] = 0.9;
    foregroundData[14] = 1;

    const alpha = createAlphaChannelData({ width, height, data: alphaData });
    const foreground = createForegroundImageData({
      width,
      height,
      data: foregroundData,
    });
    const originalAlpha = new Float32Array(alphaData);
    const originalForeground = new Float32Array(foregroundData);

    trimTransparentBorders({ alpha, foreground });

    expect(alpha.data).toEqual(originalAlpha);
    expect(foreground.data).toEqual(originalForeground);
  });
});
