import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { linearToSrgb, srgbToLinear } from "../../src/color/color-converter.js";
import { createImageData } from "../validation/test-image.js";
import { createLinearImageData } from "./test-linear-image.js";

function imageDataArbitrary(): fc.Arbitrary<{
  width: number;
  height: number;
  data: Uint8Array;
}> {
  return fc
    .integer({ min: 1, max: 8 })
    .chain((width) =>
      fc.integer({ min: 1, max: 8 }).map((height) => ({
        width,
        height,
      })),
    )
    .chain(({ width, height }) => {
      const pixelCount = width * height;
      return fc
        .array(fc.integer({ min: 0, max: 255 }), {
          minLength: pixelCount * 4,
          maxLength: pixelCount * 4,
        })
        .map((values) => ({
          width,
          height,
          data: new Uint8Array(values),
        }));
    });
}

function linearImageDataArbitrary(): fc.Arbitrary<{
  width: number;
  height: number;
  data: Float32Array;
}> {
  return fc
    .integer({ min: 1, max: 8 })
    .chain((width) =>
      fc.integer({ min: 1, max: 8 }).map((height) => ({
        width,
        height,
      })),
    )
    .chain(({ width, height }) => {
      const pixelCount = width * height;
      return fc
        .array(fc.float({ min: 0, max: 1, noNaN: true }), {
          minLength: pixelCount * 4,
          maxLength: pixelCount * 4,
        })
        .map((values) => ({
          width,
          height,
          data: new Float32Array(values),
        }));
    });
}

describe("color conversion property-based invariants", () => {
  it("round-trips sRGB through linear and back exactly", () => {
    fc.assert(
      fc.property(imageDataArbitrary(), ({ width, height, data }) => {
        const image = createImageData({ width, height, data });
        const linear = srgbToLinear(image);
        const recovered = linearToSrgb(linear);

        expect(recovered.width).toBe(width);
        expect(recovered.height).toBe(height);
        expect(recovered.format).toBe("rgba8");
        expect(recovered.channels).toBe(4);
        expect(recovered.data).toEqual(data);
      }),
    );
  });

  it("srgbToLinear preserves dimensions and produces valid ranges", () => {
    fc.assert(
      fc.property(imageDataArbitrary(), ({ width, height, data }) => {
        const image = createImageData({ width, height, data });
        const linear = srgbToLinear(image);

        expect(linear.width).toBe(width);
        expect(linear.height).toBe(height);
        expect(linear.channels).toBe(4);
        expect(linear.format).toBe("linear-rgba8");
        expect(linear.data).toBeInstanceOf(Float32Array);
        expect(linear.data.length).toBe(width * height * 4);

        for (const value of linear.data) {
          expect(Number.isFinite(value)).toBe(true);
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThanOrEqual(1);
        }
      }),
    );
  });

  it("linearToSrgb preserves dimensions and produces valid ranges", () => {
    fc.assert(
      fc.property(linearImageDataArbitrary(), ({ width, height, data }) => {
        const linear = createLinearImageData({ width, height, data });
        const image = linearToSrgb(linear);

        expect(image.width).toBe(width);
        expect(image.height).toBe(height);
        expect(image.channels).toBe(4);
        expect(image.format).toBe("rgba8");
        expect(image.data).toBeInstanceOf(Uint8Array);
        expect(image.data.length).toBe(width * height * 4);

        for (const value of image.data) {
          expect(Number.isFinite(value)).toBe(true);
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThanOrEqual(255);
        }
      }),
    );
  });

  it("srgbToLinear is deterministic", () => {
    fc.assert(
      fc.property(imageDataArbitrary(), ({ width, height, data }) => {
        const image = createImageData({ width, height, data });
        const resultA = srgbToLinear(image);
        const resultB = srgbToLinear(image);

        expect(resultA.data).toEqual(resultB.data);
      }),
    );
  });

  it("linearToSrgb is deterministic", () => {
    fc.assert(
      fc.property(linearImageDataArbitrary(), ({ width, height, data }) => {
        const linear = createLinearImageData({ width, height, data });
        const resultA = linearToSrgb(linear);
        const resultB = linearToSrgb(linear);

        expect(resultA.data).toEqual(resultB.data);
      }),
    );
  });

  it("does not mutate the input sRGB buffer", () => {
    fc.assert(
      fc.property(imageDataArbitrary(), ({ width, height, data }) => {
        const original = new Uint8Array(data);
        const image = createImageData({ width, height, data });
        srgbToLinear(image);

        expect(data).toEqual(original);
      }),
    );
  });

  it("does not mutate the input linear buffer", () => {
    fc.assert(
      fc.property(linearImageDataArbitrary(), ({ width, height, data }) => {
        const original = new Float32Array(data);
        const linear = createLinearImageData({ width, height, data });
        linearToSrgb(linear);

        expect(data).toEqual(original);
      }),
    );
  });
});
