import { describe, expect, it } from "vitest";
import { createLinearImageData } from "../color/test-linear-image.js";
import type { LinearImageData } from "../../src/color/index.js";
import type { AlphaChannelData } from "../../src/reconstruction/index.js";
import {
  reconstructForeground,
  ForegroundReconstructionError,
} from "../../src/reconstruction/index.js";
import { composeObservation, constantAlpha, constantForeground } from "./helpers.js";

const WHITE_BACKGROUND: readonly [number, number, number] = [1, 1, 1];
const BLACK_BACKGROUND: readonly [number, number, number] = [0, 0, 0];

function createAlphaChannelData(options: {
  width: number;
  height: number;
  data?: Float32Array;
}): AlphaChannelData {
  const { width, height } = options;
  const pixelCount = width * height;
  const data = options.data ?? new Float32Array(pixelCount);

  if (data.length !== pixelCount) {
    throw new Error("Alpha data length does not match dimensions");
  }

  return {
    width,
    height,
    channels: 1,
    format: "alpha",
    data,
  };
}

function makeOptions(
  observation: LinearImageData,
  background: readonly [number, number, number],
  alpha: AlphaChannelData,
): {
  observation: LinearImageData;
  background: readonly [number, number, number];
  alpha: AlphaChannelData;
} {
  return { observation, background, alpha };
}

describe("reconstructForeground", () => {
  it("recovers fully opaque pixels as the original foreground color", () => {
    const foreground: readonly [number, number, number] = [0.8, 0.3, 0.6];
    const observation = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(1),
      background: WHITE_BACKGROUND,
    });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([1]),
    });

    const result = reconstructForeground(makeOptions(observation, WHITE_BACKGROUND, alpha));

    expect(result.data[0]).toBeCloseTo(foreground[0], 6);
    expect(result.data[1]).toBeCloseTo(foreground[1], 6);
    expect(result.data[2]).toBeCloseTo(foreground[2], 6);
  });

  it("returns black fallback for fully transparent pixels", () => {
    const foreground: readonly [number, number, number] = [0.8, 0.3, 0.6];
    const observation = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(0),
      background: WHITE_BACKGROUND,
    });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([0]),
    });

    const result = reconstructForeground(makeOptions(observation, WHITE_BACKGROUND, alpha));

    expect(result.data[0]).toBe(0);
    expect(result.data[1]).toBe(0);
    expect(result.data[2]).toBe(0);
  });

  it("recovers semi-transparent pixels", () => {
    const foreground: readonly [number, number, number] = [0.4, 0.6, 0.8];
    const background: readonly [number, number, number] = [1, 0, 0.2];
    const alphaValue = 0.5;

    const observation = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alphaValue),
      background,
    });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([alphaValue]),
    });

    const result = reconstructForeground(makeOptions(observation, background, alpha));

    expect(result.data[0]).toBeCloseTo(foreground[0], 6);
    expect(result.data[1]).toBeCloseTo(foreground[1], 6);
    expect(result.data[2]).toBeCloseTo(foreground[2], 6);
  });

  it("recovers arbitrary foreground colors", () => {
    const width = 2;
    const height = 2;
    const foregrounds: readonly [number, number, number][] = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [0.5, 0.5, 0.5],
    ];
    const alphaValue = 0.6;

    const observation = composeObservation({
      width,
      height,
      foreground: (pixel) => foregrounds[pixel],
      alpha: constantAlpha(alphaValue),
      background: WHITE_BACKGROUND,
    });
    const alpha = createAlphaChannelData({
      width,
      height,
      data: new Float32Array(width * height).fill(alphaValue),
    });

    const result = reconstructForeground(makeOptions(observation, WHITE_BACKGROUND, alpha));

    for (let i = 0; i < foregrounds.length; i++) {
      expect(result.data[i * 3]).toBeCloseTo(foregrounds[i][0], 6);
      expect(result.data[i * 3 + 1]).toBeCloseTo(foregrounds[i][1], 6);
      expect(result.data[i * 3 + 2]).toBeCloseTo(foregrounds[i][2], 6);
    }
  });

  it("recovers foreground against arbitrary background colors", () => {
    const foreground: readonly [number, number, number] = [0.1, 0.9, 0.5];
    const background: readonly [number, number, number] = [0.2, 0.3, 0.4];
    const alphaValue = 0.75;

    const observation = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alphaValue),
      background,
    });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([alphaValue]),
    });

    const result = reconstructForeground(makeOptions(observation, background, alpha));

    expect(result.data[0]).toBeCloseTo(foreground[0], 6);
    expect(result.data[1]).toBeCloseTo(foreground[1], 6);
    expect(result.data[2]).toBeCloseTo(foreground[2], 6);
  });

  it("uses black fallback for alpha below ALPHA_THRESHOLD", () => {
    const foreground: readonly [number, number, number] = [0.2, 0.4, 0.6];
    const background: readonly [number, number, number] = [0.5, 0.5, 0.5];
    const alphaValue = 0.005;

    const observation = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alphaValue),
      background,
    });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([alphaValue]),
    });

    const result = reconstructForeground(makeOptions(observation, background, alpha));

    expect(result.data[0]).toBe(0);
    expect(result.data[1]).toBe(0);
    expect(result.data[2]).toBe(0);
  });

  it("applies the recovery equation for alpha just above ALPHA_THRESHOLD", () => {
    const foreground: readonly [number, number, number] = [0.2, 0.4, 0.6];
    const background: readonly [number, number, number] = [0.5, 0.5, 0.5];
    const alphaValue = 0.02;

    const observation = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alphaValue),
      background,
    });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([alphaValue]),
    });

    const result = reconstructForeground(makeOptions(observation, background, alpha));

    expect(result.data[0]).toBeCloseTo(foreground[0], 5);
    expect(result.data[1]).toBeCloseTo(foreground[1], 5);
    expect(result.data[2]).toBeCloseTo(foreground[2], 5);
  });

  it("clamps recovered foreground values to [0, 1]", () => {
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([0.5]),
    });

    const highObservation = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([1, 1, 1, 1]),
    });
    const lowObservation = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([0, 0, 0, 1]),
    });

    const highResult = reconstructForeground(makeOptions(highObservation, BLACK_BACKGROUND, alpha));
    const lowResult = reconstructForeground(makeOptions(lowObservation, WHITE_BACKGROUND, alpha));

    expect(highResult.data[0]).toBe(1);
    expect(highResult.data[1]).toBe(1);
    expect(highResult.data[2]).toBe(1);

    expect(lowResult.data[0]).toBe(0);
    expect(lowResult.data[1]).toBe(0);
    expect(lowResult.data[2]).toBe(0);
  });

  it("produces deterministic output for identical inputs", () => {
    const foreground: readonly [number, number, number] = [0.3, 0.6, 0.9];
    const background: readonly [number, number, number] = [0.1, 0.8, 0.7];
    const alphaValue = 0.4;

    const observation = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alphaValue),
      background,
    });
    const alpha = createAlphaChannelData({
      width: 4,
      height: 4,
      data: new Float32Array(16).fill(alphaValue),
    });

    const options = makeOptions(observation, background, alpha);
    const resultA = reconstructForeground(options);
    const resultB = reconstructForeground(options);

    expect(resultA.data).toEqual(resultB.data);
    expect(resultA.data).toBeInstanceOf(Float32Array);
    expect(resultA.format).toBe("linear-rgb");
    expect(resultA.channels).toBe(3);
  });

  it("throws when observation and alpha dimensions do not match", () => {
    const observation = composeObservation({
      width: 2,
      height: 2,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: WHITE_BACKGROUND,
    });
    const alpha = createAlphaChannelData({
      width: 3,
      height: 2,
      data: new Float32Array(6),
    });

    expect(() => reconstructForeground(makeOptions(observation, WHITE_BACKGROUND, alpha))).toThrow(
      ForegroundReconstructionError,
    );
  });

  it("throws when observation is not in linear-rgba8 format", () => {
    const observation = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([0, 0, 0, 1]),
    });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([1]),
    });

    const malformed = {
      ...observation,
      format: "rgba8" as const,
    } as unknown as LinearImageData;

    expect(() => reconstructForeground(makeOptions(malformed, WHITE_BACKGROUND, alpha))).toThrow(
      ForegroundReconstructionError,
    );
  });

  it("throws when observation has the wrong number of channels", () => {
    const observation = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([0, 0, 0, 1]),
    });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([1]),
    });

    const malformed = {
      ...observation,
      channels: 3,
      data: new Float32Array(3),
    } as unknown as LinearImageData;

    expect(() => reconstructForeground(makeOptions(malformed, WHITE_BACKGROUND, alpha))).toThrow(
      ForegroundReconstructionError,
    );
  });

  it("throws when observation buffer size does not match dimensions", () => {
    const observation = createLinearImageData({
      width: 2,
      height: 2,
      data: new Float32Array(4),
    });
    const alpha = createAlphaChannelData({
      width: 2,
      height: 2,
      data: new Float32Array(4),
    });

    expect(() => reconstructForeground(makeOptions(observation, WHITE_BACKGROUND, alpha))).toThrow(
      ForegroundReconstructionError,
    );
  });

  it("throws when alpha format is not alpha", () => {
    const observation = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([0, 0, 0, 1]),
    });
    const alpha = {
      width: 1,
      height: 1,
      channels: 1,
      format: "linear-rgba8" as const,
      data: new Float32Array([1]),
    } as unknown as AlphaChannelData;

    expect(() => reconstructForeground(makeOptions(observation, WHITE_BACKGROUND, alpha))).toThrow(
      ForegroundReconstructionError,
    );
  });

  it("throws when alpha channel count is not 1", () => {
    const observation = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([0, 0, 0, 1]),
    });
    const alpha = {
      width: 1,
      height: 1,
      channels: 3,
      format: "alpha" as const,
      data: new Float32Array(3),
    } as unknown as AlphaChannelData;

    expect(() => reconstructForeground(makeOptions(observation, WHITE_BACKGROUND, alpha))).toThrow(
      ForegroundReconstructionError,
    );
  });

  it("throws when alpha buffer size does not match dimensions", () => {
    const observation = createLinearImageData({
      width: 2,
      height: 2,
      data: new Float32Array(16),
    });
    const alpha = {
      width: 2,
      height: 2,
      channels: 1,
      format: "alpha" as const,
      data: new Float32Array(3),
    } as AlphaChannelData;

    expect(() => reconstructForeground(makeOptions(observation, WHITE_BACKGROUND, alpha))).toThrow(
      ForegroundReconstructionError,
    );
  });

  it("throws when alpha values are outside [0, 1]", () => {
    const observation = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([0, 0, 0, 1]),
    });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([1.5]),
    });

    expect(() => reconstructForeground(makeOptions(observation, WHITE_BACKGROUND, alpha))).toThrow(
      ForegroundReconstructionError,
    );
  });

  it("throws when alpha values are not finite", () => {
    const observation = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([0, 0, 0, 1]),
    });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([Number.NaN]),
    });

    expect(() => reconstructForeground(makeOptions(observation, WHITE_BACKGROUND, alpha))).toThrow(
      ForegroundReconstructionError,
    );
  });

  it("throws when observation values are outside [0, 1]", () => {
    const observation = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([1.5, 0, 0, 1]),
    });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([1]),
    });

    expect(() => reconstructForeground(makeOptions(observation, WHITE_BACKGROUND, alpha))).toThrow(
      ForegroundReconstructionError,
    );
  });

  it("throws when observation values are not finite", () => {
    const observation = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([Number.NaN, 0, 0, 1]),
    });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([1]),
    });

    expect(() => reconstructForeground(makeOptions(observation, WHITE_BACKGROUND, alpha))).toThrow(
      ForegroundReconstructionError,
    );
  });

  it("throws when background values are outside [0, 1]", () => {
    const observation = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([0, 0, 0, 1]),
    });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([1]),
    });

    expect(() => reconstructForeground(makeOptions(observation, [-0.1, 0, 0], alpha))).toThrow(
      ForegroundReconstructionError,
    );
  });

  it("throws when background values are not finite", () => {
    const observation = createLinearImageData({
      width: 1,
      height: 1,
      data: new Float32Array([0, 0, 0, 1]),
    });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([1]),
    });

    expect(() =>
      reconstructForeground(makeOptions(observation, [Number.NaN, 0, 0], alpha)),
    ).toThrow(ForegroundReconstructionError);
  });

  it("does not mutate the input observation", () => {
    const observation = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([0.2, 0.4, 0.6]),
      alpha: constantAlpha(0.5),
      background: WHITE_BACKGROUND,
    });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([0.5]),
    });

    const originalObservation = new Float32Array(observation.data);
    const originalAlpha = new Float32Array(alpha.data);

    reconstructForeground(makeOptions(observation, WHITE_BACKGROUND, alpha));

    expect(observation.data).toEqual(originalObservation);
    expect(alpha.data).toEqual(originalAlpha);
  });
});
