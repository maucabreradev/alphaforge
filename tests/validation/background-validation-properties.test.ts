import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import {
  measureBackgroundColor,
  validateBackgroundColors,
} from "../../src/validation/background-validation.js";
import { createImageData } from "./test-image.js";

function createImageArbitrary(
  width: number,
  height: number,
): fc.Arbitrary<ReturnType<typeof createImageData>> {
  return fc
    .array(fc.integer({ min: 0, max: 255 }), {
      minLength: width * height * 4,
      maxLength: width * height * 4,
    })
    .map((values) => {
      const data = new Uint8Array(values);
      for (let i = 0; i < data.length; i += 4) {
        data[i + 3] = 255;
      }
      return createImageData({ width, height, data });
    });
}

function smallImageArbitrary(): fc.Arbitrary<ReturnType<typeof createImageData>> {
  return fc
    .integer({ min: 1, max: 8 })
    .chain((width) =>
      fc.integer({ min: 1, max: 8 }).chain((height) => createImageArbitrary(width, height)),
    );
}

function linearColorArbitrary(): fc.Arbitrary<readonly [number, number, number]> {
  return fc.tuple(
    fc.float({ min: 0, max: 1, noNaN: true }),
    fc.float({ min: 0, max: 1, noNaN: true }),
    fc.float({ min: 0, max: 1, noNaN: true }),
  );
}

describe("background validation property-based invariants", () => {
  it("is deterministic for identical inputs", () => {
    fc.assert(
      fc.property(
        smallImageArbitrary(),
        smallImageArbitrary(),
        linearColorArbitrary(),
        linearColorArbitrary(),
        (imageA, imageB, backgroundA, backgroundB) => {
          const options = {
            imageA,
            imageB,
            backgroundA,
            backgroundB,
          };
          const resultA = validateBackgroundColors(options);
          const resultB = validateBackgroundColors(options);

          expect(resultA.isValid).toBe(resultB.isValid);
          expect(resultA.distanceA).toBe(resultB.distanceA);
          expect(resultA.distanceB).toBe(resultB.distanceB);
          expect(resultA.measuredA.sampleCount).toBe(resultB.measuredA.sampleCount);
          expect(resultA.measuredB.sampleCount).toBe(resultB.measuredB.sampleCount);
        },
      ),
    );
  });

  it("does not mutate the input images", () => {
    fc.assert(
      fc.property(
        smallImageArbitrary(),
        smallImageArbitrary(),
        linearColorArbitrary(),
        linearColorArbitrary(),
        (imageA, imageB, backgroundA, backgroundB) => {
          const originalA = new Uint8Array(imageA.data);
          const originalB = new Uint8Array(imageB.data);

          validateBackgroundColors({
            imageA,
            imageB,
            backgroundA,
            backgroundB,
          });

          expect(imageA.data).toEqual(originalA);
          expect(imageB.data).toEqual(originalB);
        },
      ),
    );
  });

  it("produces measured colors in the valid linear RGB range", () => {
    fc.assert(
      fc.property(smallImageArbitrary(), (image) => {
        const measured = measureBackgroundColor(image, 1);

        expect(measured.mean[0]).toBeGreaterThanOrEqual(0);
        expect(measured.mean[0]).toBeLessThanOrEqual(1);
        expect(measured.mean[1]).toBeGreaterThanOrEqual(0);
        expect(measured.mean[1]).toBeLessThanOrEqual(1);
        expect(measured.mean[2]).toBeGreaterThanOrEqual(0);
        expect(measured.mean[2]).toBeLessThanOrEqual(1);

        expect(measured.min[0]).toBeGreaterThanOrEqual(0);
        expect(measured.min[0]).toBeLessThanOrEqual(1);
        expect(measured.max[0]).toBeGreaterThanOrEqual(0);
        expect(measured.max[0]).toBeLessThanOrEqual(1);
      }),
    );
  });

  it("reports a non-negative sample count", () => {
    fc.assert(
      fc.property(smallImageArbitrary(), (image) => {
        const measured = measureBackgroundColor(image, 1);
        expect(measured.sampleCount).toBeGreaterThanOrEqual(0);
      }),
    );
  });

  it("produces distances in the valid range [0, sqrt(3)]", () => {
    fc.assert(
      fc.property(
        smallImageArbitrary(),
        smallImageArbitrary(),
        linearColorArbitrary(),
        linearColorArbitrary(),
        (imageA, imageB, backgroundA, backgroundB) => {
          const result = validateBackgroundColors({
            imageA,
            imageB,
            backgroundA,
            backgroundB,
          });

          expect(result.distanceA).toBeGreaterThanOrEqual(0);
          expect(result.distanceA).toBeLessThanOrEqual(Math.sqrt(3));
          expect(result.distanceB).toBeGreaterThanOrEqual(0);
          expect(result.distanceB).toBeLessThanOrEqual(Math.sqrt(3));
        },
      ),
    );
  });

  it("reports valid true when declared colors match a uniform border", () => {
    fc.assert(
      fc.property(
        fc.tuple(
          fc.integer({ min: 0, max: 255 }),
          fc.integer({ min: 0, max: 255 }),
          fc.integer({ min: 0, max: 255 }),
        ),
        fc.integer({ min: 1, max: 16 }),
        fc.integer({ min: 1, max: 16 }),
        fc.float({ min: 0, max: 1, noNaN: true }),
        (srgbColor, width, height, threshold) => {
          const data = new Uint8Array(width * height * 4);
          for (let i = 0; i < width * height; i += 1) {
            data[i * 4] = srgbColor[0];
            data[i * 4 + 1] = srgbColor[1];
            data[i * 4 + 2] = srgbColor[2];
            data[i * 4 + 3] = 255;
          }

          const image = createImageData({ width, height, data });
          const measured = measureBackgroundColor(image, 1);
          const result = validateBackgroundColors({
            imageA: image,
            imageB: image,
            backgroundA: measured.mean,
            backgroundB: measured.mean,
            threshold: Math.max(1e-6, threshold),
          });

          expect(result.distanceA).toBeCloseTo(0, 10);
          expect(result.distanceB).toBeCloseTo(0, 10);
          expect(result.isValid).toBe(true);
        },
      ),
    );
  });
});
