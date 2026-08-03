import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { reconstructAlpha } from "../../src/reconstruction/index.js";
import { composeObservation, constantAlpha, constantForeground } from "./helpers.js";

const WHITE_BACKGROUND: readonly [number, number, number] = [1, 1, 1];
const BLACK_BACKGROUND: readonly [number, number, number] = [0, 0, 0];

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

describe("alpha reconstruction property-based invariants", () => {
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
          const observation1 = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: WHITE_BACKGROUND,
          });
          const observation2 = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: BLACK_BACKGROUND,
          });
          const options = {
            input1: { observation: observation1, background: WHITE_BACKGROUND },
            input2: { observation: observation2, background: BLACK_BACKGROUND },
          };
          const resultA = reconstructAlpha(options);
          const resultB = reconstructAlpha(options);

          expect(resultA.data).toEqual(resultB.data);
        },
      ),
    );
  });

  it("is invariant to observation order", () => {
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
          const observation1 = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: WHITE_BACKGROUND,
          });
          const observation2 = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: BLACK_BACKGROUND,
          });

          const resultA = reconstructAlpha({
            input1: { observation: observation1, background: WHITE_BACKGROUND },
            input2: { observation: observation2, background: BLACK_BACKGROUND },
          });
          const resultB = reconstructAlpha({
            input1: { observation: observation2, background: BLACK_BACKGROUND },
            input2: { observation: observation1, background: WHITE_BACKGROUND },
          });

          expect(resultA.data).toEqual(resultB.data);
        },
      ),
    );
  });

  it("preserves alpha channel dimensions and buffer size", () => {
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
          const observation1 = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: WHITE_BACKGROUND,
          });
          const observation2 = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: BLACK_BACKGROUND,
          });
          const result = reconstructAlpha({
            input1: { observation: observation1, background: WHITE_BACKGROUND },
            input2: { observation: observation2, background: BLACK_BACKGROUND },
          });

          expect(result.width).toBe(width);
          expect(result.height).toBe(height);
          expect(result.channels).toBe(1);
          expect(result.format).toBe("alpha");
          expect(result.data).toBeInstanceOf(Float32Array);
          expect(result.data.length).toBe(width * height);
        },
      ),
    );
  });

  it("produces alpha values in [0, 1]", () => {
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
          const observation1 = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: WHITE_BACKGROUND,
          });
          const observation2 = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: BLACK_BACKGROUND,
          });
          const result = reconstructAlpha({
            input1: { observation: observation1, background: WHITE_BACKGROUND },
            input2: { observation: observation2, background: BLACK_BACKGROUND },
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

  it("does not mutate the input observations", () => {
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
          const observation1 = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: WHITE_BACKGROUND,
          });
          const observation2 = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: BLACK_BACKGROUND,
          });
          const original1 = new Float32Array(observation1.data);
          const original2 = new Float32Array(observation2.data);

          reconstructAlpha({
            input1: { observation: observation1, background: WHITE_BACKGROUND },
            input2: { observation: observation2, background: BLACK_BACKGROUND },
          });

          expect(observation1.data).toEqual(original1);
          expect(observation2.data).toEqual(original2);
        },
      ),
    );
  });

  it("recovers constant alpha values approximately", () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 1, noNaN: true }).chain((alphaValue) =>
          fc.integer({ min: 1, max: 8 }).chain((width) =>
            fc.integer({ min: 1, max: 8 }).map((height) => ({
              alphaValue,
              width,
              height,
            })),
          ),
        ),
        ({ alphaValue, width, height }) => {
          const foreground = constantForeground([0.4, 0.6, 0.8]);
          const alpha = constantAlpha(alphaValue);
          const observation1 = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: WHITE_BACKGROUND,
          });
          const observation2 = composeObservation({
            width,
            height,
            foreground,
            alpha,
            background: BLACK_BACKGROUND,
          });
          const result = reconstructAlpha({
            input1: { observation: observation1, background: WHITE_BACKGROUND },
            input2: { observation: observation2, background: BLACK_BACKGROUND },
          });

          for (const value of result.data) {
            expect(value).toBeCloseTo(alphaValue, 5);
          }
        },
      ),
    );
  });
});
