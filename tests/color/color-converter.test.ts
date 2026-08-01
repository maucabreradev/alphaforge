import { describe, expect, it } from "vitest";
import { createImageData } from "../validation/test-image.js";
import { createLinearImageData } from "./test-linear-image.js";
import { ColorConversionError } from "../../src/color/color-errors.js";
import { linearToSrgb, srgbToLinear } from "../../src/color/color-converter.js";

describe("srgbToLinear", () => {
  it("converts pure black", () => {
    const image = createImageData({
      width: 1,
      height: 1,
      data: new Uint8Array([0, 0, 0, 255]),
    });
    const linear = srgbToLinear(image);

    expect(linear.data[0]).toBe(0);
    expect(linear.data[1]).toBe(0);
    expect(linear.data[2]).toBe(0);
    expect(linear.data[3]).toBe(1);
  });

  it("converts pure white", () => {
    const image = createImageData({
      width: 1,
      height: 1,
      data: new Uint8Array([255, 255, 255, 255]),
    });
    const linear = srgbToLinear(image);

    expect(linear.data[0]).toBe(1);
    expect(linear.data[1]).toBe(1);
    expect(linear.data[2]).toBe(1);
    expect(linear.data[3]).toBe(1);
  });

  it("converts red", () => {
    const image = createImageData({
      width: 1,
      height: 1,
      data: new Uint8Array([255, 0, 0, 255]),
    });
    const linear = srgbToLinear(image);

    expect(linear.data[0]).toBe(1);
    expect(linear.data[1]).toBe(0);
    expect(linear.data[2]).toBe(0);
    expect(linear.data[3]).toBe(1);
  });

  it("converts green", () => {
    const image = createImageData({
      width: 1,
      height: 1,
      data: new Uint8Array([0, 255, 0, 255]),
    });
    const linear = srgbToLinear(image);

    expect(linear.data[0]).toBe(0);
    expect(linear.data[1]).toBe(1);
    expect(linear.data[2]).toBe(0);
    expect(linear.data[3]).toBe(1);
  });

  it("converts blue", () => {
    const image = createImageData({
      width: 1,
      height: 1,
      data: new Uint8Array([0, 0, 255, 255]),
    });
    const linear = srgbToLinear(image);

    expect(linear.data[0]).toBe(0);
    expect(linear.data[1]).toBe(0);
    expect(linear.data[2]).toBe(1);
    expect(linear.data[3]).toBe(1);
  });

  it("converts middle gray", () => {
    const image = createImageData({
      width: 1,
      height: 1,
      data: new Uint8Array([128, 128, 128, 255]),
    });
    const linear = srgbToLinear(image);

    expect(linear.data[0]).toBeCloseTo(0.21586, 5);
    expect(linear.data[1]).toBeCloseTo(0.21586, 5);
    expect(linear.data[2]).toBeCloseTo(0.21586, 5);
    expect(linear.data[3]).toBe(1);
  });

  it("preserves alpha values", () => {
    const image = createImageData({
      width: 1,
      height: 1,
      data: new Uint8Array([255, 255, 255, 128]),
    });
    const linear = srgbToLinear(image);

    expect(linear.data[3]).toBeCloseTo(128 / 255, 7);
  });

  it("does not mutate the input image", () => {
    const originalData = new Uint8Array([255, 0, 0, 255]);
    const image = createImageData({
      width: 1,
      height: 1,
      data: originalData,
    });
    const linear = srgbToLinear(image);

    expect(linear.data).not.toBe(originalData);
    expect(image.data).toBe(originalData);
    expect(image.data[0]).toBe(255);
  });

  it("throws for invalid format", () => {
    const image = createImageData({
      width: 1,
      height: 1,
      format: "rgb8",
      channels: 3,
      data: new Uint8Array([255, 0, 0]),
    });

    expect(() => srgbToLinear(image)).toThrow(ColorConversionError);
  });

  it("throws for invalid channel count", () => {
    const image = createImageData({
      width: 1,
      height: 1,
      channels: 3,
      data: new Uint8Array([255, 0, 0]),
    });

    expect(() => srgbToLinear(image)).toThrow(ColorConversionError);
  });

  it("throws for mismatched buffer length", () => {
    const image = createImageData({
      width: 2,
      height: 2,
      data: new Uint8Array([255, 0, 0, 255]),
    });

    expect(() => srgbToLinear(image)).toThrow(ColorConversionError);
  });
});

describe("linearToSrgb", () => {
  it("converts pure black", () => {
    const linear = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([0, 0, 0, 1]),
    });
    const image = linearToSrgb(linear);

    expect(image.data[0]).toBe(0);
    expect(image.data[1]).toBe(0);
    expect(image.data[2]).toBe(0);
    expect(image.data[3]).toBe(255);
  });

  it("converts pure white", () => {
    const linear = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([1, 1, 1, 1]),
    });
    const image = linearToSrgb(linear);

    expect(image.data[0]).toBe(255);
    expect(image.data[1]).toBe(255);
    expect(image.data[2]).toBe(255);
    expect(image.data[3]).toBe(255);
  });

  it("converts red", () => {
    const linear = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([1, 0, 0, 1]),
    });
    const image = linearToSrgb(linear);

    expect(image.data[0]).toBe(255);
    expect(image.data[1]).toBe(0);
    expect(image.data[2]).toBe(0);
    expect(image.data[3]).toBe(255);
  });

  it("converts middle gray", () => {
    const linear = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([0.21586, 0.21586, 0.21586, 1]),
    });
    const image = linearToSrgb(linear);

    expect(image.data[0]).toBe(128);
    expect(image.data[1]).toBe(128);
    expect(image.data[2]).toBe(128);
    expect(image.data[3]).toBe(255);
  });

  it("restores alpha values", () => {
    const linear = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([1, 1, 1, 128 / 255]),
    });
    const image = linearToSrgb(linear);

    expect(image.data[3]).toBe(128);
  });

  it("does not mutate the input image", () => {
    const originalData = new Float32Array([1, 0, 0, 1]);
    const linear = createLinearImageData({
      width: 1,
      height: 1,
      data: originalData,
    });
    const image = linearToSrgb(linear);

    expect(image.data).not.toBe(originalData);
    expect(linear.data).toBe(originalData);
    expect(linear.data[0]).toBe(1);
  });

  it("throws for invalid format", () => {
    const linear = createLinearImageData({
      width: 1,
      height: 1,
    });
    // Force an invalid format for the error test.
    const invalid = { ...linear, format: "rgba8" as const };

    expect(() => linearToSrgb(invalid as unknown as typeof linear)).toThrow(ColorConversionError);
  });

  it("throws for mismatched buffer length", () => {
    const linear = createLinearImageData({
      width: 2,
      height: 2,
      data: new Float32Array([1, 0, 0, 1]),
    });

    expect(() => linearToSrgb(linear)).toThrow(ColorConversionError);
  });
});

describe("sRGB round-trip", () => {
  it("recovers an image with several colors", () => {
    const width = 2;
    const height = 2;
    const pixels: [number, number, number, number][] = [
      [0, 0, 0, 255],
      [255, 255, 255, 255],
      [255, 0, 0, 128],
      [128, 128, 128, 255],
    ];
    const buffer = new Uint8Array(width * height * 4);
    for (let i = 0; i < pixels.length; i++) {
      const pixel = pixels[i];
      const offset = i * 4;
      buffer[offset] = pixel[0];
      buffer[offset + 1] = pixel[1];
      buffer[offset + 2] = pixel[2];
      buffer[offset + 3] = pixel[3];
    }

    const image = createImageData({ width, height, data: buffer });
    const linear = srgbToLinear(image);
    const recovered = linearToSrgb(linear);

    expect(recovered.data).toEqual(buffer);
    expect(recovered.width).toBe(width);
    expect(recovered.height).toBe(height);
    expect(recovered.format).toBe("rgba8");
  });

  it("recovers an image with random colors", () => {
    const width = 4;
    const height = 4;
    const buffer = new Uint8Array(width * height * 4);
    for (let i = 0; i < buffer.length; i += 4) {
      buffer[i] = Math.round(Math.random() * 255);
      buffer[i + 1] = Math.round(Math.random() * 255);
      buffer[i + 2] = Math.round(Math.random() * 255);
      buffer[i + 3] = Math.round(Math.random() * 255);
    }

    const image = createImageData({ width, height, data: buffer });
    const linear = srgbToLinear(image);
    const recovered = linearToSrgb(linear);

    expect(recovered.data).toEqual(buffer);
  });
});

it("exports the public color conversion API", () => {
  expect(typeof srgbToLinear).toBe("function");
  expect(typeof linearToSrgb).toBe("function");
});
