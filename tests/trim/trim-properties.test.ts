import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { trimTransparentBorders, TrimError } from "../../src/trim/index.js";
import type { AlphaChannelData, ForegroundImageData } from "../../src/reconstruction/index.js";

function alphaArbitrary(width: number, height: number): fc.Arbitrary<AlphaChannelData> {
  return fc
    .array(fc.float({ min: 0, max: 1, noNaN: true }), {
      minLength: width * height,
      maxLength: width * height,
    })
    .map((values) => ({
      width,
      height,
      channels: 1 as const,
      format: "alpha" as const,
      data: new Float32Array(values),
    }));
}

function foregroundArbitrary(width: number, height: number): fc.Arbitrary<ForegroundImageData> {
  return fc
    .array(fc.float({ min: 0, max: 1, noNaN: true }), {
      minLength: width * height * 3,
      maxLength: width * height * 3,
    })
    .map((values) => ({
      width,
      height,
      channels: 3 as const,
      format: "linear-rgb" as const,
      data: new Float32Array(values),
    }));
}

function nonEmptyAlphaArbitrary(width: number, height: number): fc.Arbitrary<AlphaChannelData> {
  return alphaArbitrary(width, height).filter((alpha) =>
    alpha.data.some((value) => value > DEFAULT_TRIM_THRESHOLD),
  );
}

const DEFAULT_TRIM_THRESHOLD = 0.001;

describe("trimTransparentBorders property-based invariants", () => {
  it("is deterministic for identical inputs", () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 8 })
          .chain((width) =>
            fc
              .integer({ min: 1, max: 8 })
              .chain((height) =>
                fc
                  .tuple(nonEmptyAlphaArbitrary(width, height), foregroundArbitrary(width, height))
                  .map(([alpha, foreground]) => ({ alpha, foreground })),
              ),
          ),
        ({ alpha, foreground }) => {
          const resultA = trimTransparentBorders({ alpha, foreground });
          const resultB = trimTransparentBorders({ alpha, foreground });
          expect(resultA.alpha.data).toEqual(resultB.alpha.data);
          expect(resultA.foreground.data).toEqual(resultB.foreground.data);
          expect(resultA.crop).toEqual(resultB.crop);
        },
      ),
    );
  });

  it("never produces NaN or Infinity", () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 8 })
          .chain((width) =>
            fc
              .integer({ min: 1, max: 8 })
              .chain((height) =>
                fc
                  .tuple(nonEmptyAlphaArbitrary(width, height), foregroundArbitrary(width, height))
                  .map(([alpha, foreground]) => ({ alpha, foreground })),
              ),
          ),
        ({ alpha, foreground }) => {
          const result = trimTransparentBorders({ alpha, foreground });
          for (const value of result.alpha.data) {
            expect(Number.isFinite(value)).toBe(true);
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(1);
          }
          for (const value of result.foreground.data) {
            expect(Number.isFinite(value)).toBe(true);
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(1);
          }
        },
      ),
    );
  });

  it("produces valid dimensions that are never larger than the input", () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 16 })
          .chain((width) =>
            fc
              .integer({ min: 1, max: 16 })
              .chain((height) =>
                fc
                  .tuple(nonEmptyAlphaArbitrary(width, height), foregroundArbitrary(width, height))
                  .map(([alpha, foreground]) => ({ alpha, foreground, width, height })),
              ),
          ),
        ({ alpha, foreground, width, height }) => {
          const result = trimTransparentBorders({ alpha, foreground });
          expect(result.alpha.width).toBeGreaterThanOrEqual(1);
          expect(result.alpha.height).toBeGreaterThanOrEqual(1);
          expect(result.alpha.width).toBeLessThanOrEqual(width);
          expect(result.alpha.height).toBeLessThanOrEqual(height);
          expect(result.foreground.width).toBe(result.alpha.width);
          expect(result.foreground.height).toBe(result.alpha.height);
          expect(result.crop.x).toBeGreaterThanOrEqual(0);
          expect(result.crop.y).toBeGreaterThanOrEqual(0);
          expect(result.crop.width).toBe(result.alpha.width);
          expect(result.crop.height).toBe(result.alpha.height);
          expect(result.crop.x + result.crop.width).toBeLessThanOrEqual(width);
          expect(result.crop.y + result.crop.height).toBeLessThanOrEqual(height);
        },
      ),
    );
  });

  it("preserves every visible alpha pixel", () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 8 })
          .chain((width) =>
            fc
              .integer({ min: 1, max: 8 })
              .chain((height) =>
                fc
                  .tuple(nonEmptyAlphaArbitrary(width, height), foregroundArbitrary(width, height))
                  .map(([alpha, foreground]) => ({ alpha, foreground, width, height })),
              ),
          ),
        ({ alpha, foreground, width }) => {
          const result = trimTransparentBorders({ alpha, foreground });
          const { x, y, width: cropWidth, height: cropHeight } = result.crop;

          for (let row = 0; row < cropHeight; row++) {
            for (let col = 0; col < cropWidth; col++) {
              const originalIndex = (y + row) * width + (x + col);
              const croppedIndex = row * cropWidth + col;
              expect(result.alpha.data[croppedIndex]).toBe(alpha.data[originalIndex]);
            }
          }
        },
      ),
    );
  });

  it("preserves the matching foreground color for every visible alpha pixel", () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 8 })
          .chain((width) =>
            fc
              .integer({ min: 1, max: 8 })
              .chain((height) =>
                fc
                  .tuple(nonEmptyAlphaArbitrary(width, height), foregroundArbitrary(width, height))
                  .map(([alpha, foreground]) => ({ alpha, foreground, width, height })),
              ),
          ),
        ({ alpha, foreground, width }) => {
          const result = trimTransparentBorders({ alpha, foreground });
          const { x, y, width: cropWidth, height: cropHeight } = result.crop;

          for (let row = 0; row < cropHeight; row++) {
            for (let col = 0; col < cropWidth; col++) {
              const originalPixel = (y + row) * width + (x + col);
              const croppedPixel = row * cropWidth + col;
              expect(result.foreground.data[croppedPixel * 3]).toBe(
                foreground.data[originalPixel * 3],
              );
              expect(result.foreground.data[croppedPixel * 3 + 1]).toBe(
                foreground.data[originalPixel * 3 + 1],
              );
              expect(result.foreground.data[croppedPixel * 3 + 2]).toBe(
                foreground.data[originalPixel * 3 + 2],
              );
            }
          }
        },
      ),
    );
  });

  it("does not mutate the input buffers", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 8 }).chain((width) =>
          fc.integer({ min: 1, max: 8 }).chain((height) =>
            fc
              .tuple(nonEmptyAlphaArbitrary(width, height), foregroundArbitrary(width, height))
              .map(([alpha, foreground]) => {
                const originalAlpha = new Float32Array(alpha.data);
                const originalForeground = new Float32Array(foreground.data);
                return { alpha, foreground, originalAlpha, originalForeground };
              }),
          ),
        ),
        ({ alpha, foreground, originalAlpha, originalForeground }) => {
          trimTransparentBorders({ alpha, foreground });
          expect(alpha.data).toEqual(originalAlpha);
          expect(foreground.data).toEqual(originalForeground);
        },
      ),
    );
  });

  it("throws TrimError for every fully transparent image", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 32 }).chain((width) =>
          fc.integer({ min: 1, max: 32 }).chain((height) =>
            fc
              .tuple(
                fc.constant({
                  width,
                  height,
                  channels: 1 as const,
                  format: "alpha" as const,
                  data: new Float32Array(width * height),
                }),
                foregroundArbitrary(width, height),
              )
              .map(([alpha, foreground]) => ({ alpha, foreground })),
          ),
        ),
        ({ alpha, foreground }) => {
          expect(() => trimTransparentBorders({ alpha, foreground })).toThrow(TrimError);
        },
      ),
    );
  });
});
