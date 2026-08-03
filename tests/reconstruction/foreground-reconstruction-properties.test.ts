import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { reconstructForeground } from "../../src/reconstruction/index.js";
import { composeObservation, constantAlpha, constantForeground } from "./helpers.js";
import { createAlphaChannelData } from "../cleanup/helpers.js";

const WHITE_BACKGROUND: readonly [number, number, number] = [1, 1, 1];

function linearColorArbitrary(): fc.Arbitrary<readonly [number, number, number]> {
  return fc.tuple(
    fc.float({ min: 0, max: 1, noNaN: true }),
    fc.float({ min: 0, max: 1, noNaN: true }),
    fc.float({ min: 0, max: 1, noNaN: true }),
  );
}

function dimensionsArbitrary(): fc.Arbitrary<{ width: number; height: number }> {
  return fc
    .integer({ min: 1, max: 8 })
    .chain((width) => fc.integer({ min: 1, max: 8 }).map((height) => ({ width, height })));
}

describe("foreground reconstruction property-based invariants", () => {
  it("is deterministic for identical inputs", () => {
    fc.assert(
      fc.property(
        dimensionsArbitrary().chain(({ width, height }) => {
          const pixelCount = width * height;
          return fc
            .tuple(
              fc.array(linearColorArbitrary(), {
                minLength: pixelCount,
                maxLength: pixelCount,
              }),
              fc.array(fc.float({ min: 0, max: 1, noNaN: true }), {
                minLength: pixelCount,
                maxLength: pixelCount,
              }),
            )
            .map(([foregrounds, alphas]) => ({
              width,
              height,
              foreground: (pixel: number) => foregrounds[pixel],
              alpha: (pixel: number) => alphas[pixel],
            }));
        }),
        ({ width, height, foreground, alpha }) => {
          const observation = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: WHITE_BACKGROUND,
          });
          const alphaChannel = createAlphaChannelData({
            width,
            height,
            data: new Float32Array(Array.from({ length: width * height }, (_, i) => alpha(i))),
          });
          const options = {
            observation,
            background: WHITE_BACKGROUND,
            alpha: alphaChannel,
          };
          const resultA = reconstructForeground(options);
          const resultB = reconstructForeground(options);

          expect(resultA.data).toEqual(resultB.data);
        },
      ),
    );
  });

  it("preserves foreground image dimensions and buffer size", () => {
    fc.assert(
      fc.property(
        dimensionsArbitrary().chain(({ width, height }) => {
          const pixelCount = width * height;
          return fc
            .tuple(
              fc.array(linearColorArbitrary(), {
                minLength: pixelCount,
                maxLength: pixelCount,
              }),
              fc.array(fc.float({ min: 0, max: 1, noNaN: true }), {
                minLength: pixelCount,
                maxLength: pixelCount,
              }),
            )
            .map(([foregrounds, alphas]) => ({
              width,
              height,
              foreground: (pixel: number) => foregrounds[pixel],
              alpha: (pixel: number) => alphas[pixel],
            }));
        }),
        ({ width, height, foreground, alpha }) => {
          const observation = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: WHITE_BACKGROUND,
          });
          const alphaChannel = createAlphaChannelData({
            width,
            height,
            data: new Float32Array(Array.from({ length: width * height }, (_, i) => alpha(i))),
          });
          const result = reconstructForeground({
            observation,
            background: WHITE_BACKGROUND,
            alpha: alphaChannel,
          });

          expect(result.width).toBe(width);
          expect(result.height).toBe(height);
          expect(result.channels).toBe(3);
          expect(result.format).toBe("linear-rgb");
          expect(result.data).toBeInstanceOf(Float32Array);
          expect(result.data.length).toBe(width * height * 3);
        },
      ),
    );
  });

  it("produces foreground color values in [0, 1]", () => {
    fc.assert(
      fc.property(
        dimensionsArbitrary().chain(({ width, height }) => {
          const pixelCount = width * height;
          return fc
            .tuple(
              fc.array(linearColorArbitrary(), {
                minLength: pixelCount,
                maxLength: pixelCount,
              }),
              fc.array(fc.float({ min: 0, max: 1, noNaN: true }), {
                minLength: pixelCount,
                maxLength: pixelCount,
              }),
            )
            .map(([foregrounds, alphas]) => ({
              width,
              height,
              foreground: (pixel: number) => foregrounds[pixel],
              alpha: (pixel: number) => alphas[pixel],
            }));
        }),
        ({ width, height, foreground, alpha }) => {
          const observation = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: WHITE_BACKGROUND,
          });
          const alphaChannel = createAlphaChannelData({
            width,
            height,
            data: new Float32Array(Array.from({ length: width * height }, (_, i) => alpha(i))),
          });
          const result = reconstructForeground({
            observation,
            background: WHITE_BACKGROUND,
            alpha: alphaChannel,
          });

          for (const value of result.data) {
            expect(Number.isFinite(value)).toBe(true);
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(1);
          }
        },
      ),
    );
  });

  it("does not mutate the input observation or alpha channel", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 8 }).chain((width) =>
          fc.integer({ min: 1, max: 8 }).chain((height) => {
            const pixelCount = width * height;
            return fc
              .tuple(
                fc.array(linearColorArbitrary(), {
                  minLength: pixelCount,
                  maxLength: pixelCount,
                }),
                fc.array(fc.float({ min: 0, max: 1, noNaN: true }), {
                  minLength: pixelCount,
                  maxLength: pixelCount,
                }),
              )
              .map(([foregrounds, alphas]) => ({
                width,
                height,
                foreground: (pixel: number) => foregrounds[pixel],
                alpha: (pixel: number) => alphas[pixel],
              }));
          }),
        ),
        ({ width, height, foreground, alpha }) => {
          const observation = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: WHITE_BACKGROUND,
          });
          const alphaChannel = createAlphaChannelData({
            width,
            height,
            data: new Float32Array(Array.from({ length: width * height }, (_, i) => alpha(i))),
          });
          const originalObservation = new Float32Array(observation.data);
          const originalAlpha = new Float32Array(alphaChannel.data);

          reconstructForeground({
            observation,
            background: WHITE_BACKGROUND,
            alpha: alphaChannel,
          });

          expect(observation.data).toEqual(originalObservation);
          expect(alphaChannel.data).toEqual(originalAlpha);
        },
      ),
    );
  });

  it("recovers constant foreground colors approximately", () => {
    fc.assert(
      fc.property(
        fc.float({ min: Math.fround(0.02), max: 1, noNaN: true }).chain((alphaValue) =>
          linearColorArbitrary().chain((foregroundColor) =>
            fc.integer({ min: 1, max: 8 }).chain((width) =>
              fc.integer({ min: 1, max: 8 }).map((height) => ({
                alphaValue,
                foregroundColor,
                width,
                height,
              })),
            ),
          ),
        ),
        ({ alphaValue, foregroundColor, width, height }) => {
          const foreground = constantForeground(foregroundColor);
          const alpha = constantAlpha(alphaValue);
          const observation = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: WHITE_BACKGROUND,
          });
          const alphaChannel = createAlphaChannelData({
            width,
            height,
            data: new Float32Array(width * height).fill(alphaValue),
          });
          const result = reconstructForeground({
            observation,
            background: WHITE_BACKGROUND,
            alpha: alphaChannel,
          });

          for (let i = 0; i < width * height; i += 1) {
            expect(result.data[i * 3]).toBeCloseTo(foregroundColor[0], 5);
            expect(result.data[i * 3 + 1]).toBeCloseTo(foregroundColor[1], 5);
            expect(result.data[i * 3 + 2]).toBeCloseTo(foregroundColor[2], 5);
          }
        },
      ),
    );
  });
});
