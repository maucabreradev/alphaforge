import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { cleanup } from "../../src/cleanup/cleanup.js";
import { applyAlphaThresholding } from "../../src/cleanup/alpha-thresholding.js";
import { applyNoiseRemoval } from "../../src/cleanup/noise-removal.js";
import {
  applyMorphologicalClosing,
  applyMorphologicalOpening,
} from "../../src/cleanup/morphology.js";
import type { AlphaChannelData } from "../../src/reconstruction/index.js";
import type {
  AlphaThresholdOptions,
  MorphologyOptions,
  NoiseRemovalOptions,
  StructuringElementOptions,
} from "../../src/cleanup/cleanup-types.js";

function alphaArbitrary(width: number, height: number): fc.Arbitrary<AlphaChannelData> {
  return fc
    .array(fc.float({ min: 0, max: 1, noNaN: true }), {
      minLength: width * height,
      maxLength: width * height,
    })
    .map((values) => ({
      width,
      height,
      channels: 1,
      format: "alpha" as const,
      data: new Float32Array(values),
    }));
}

function alphaThresholdOptionsArbitrary(): fc.Arbitrary<AlphaThresholdOptions> {
  return fc
    .tuple(fc.float({ min: 0, max: 1, noNaN: true }), fc.float({ min: 0, max: 1, noNaN: true }))
    .filter(([low, high]) => low <= high)
    .map(([alphaLow, alphaHigh]) => ({ alphaLow, alphaHigh }));
}

function noiseRemovalOptionsArbitrary(): fc.Arbitrary<NoiseRemovalOptions> {
  return fc.record({
    maxArtifactSize: fc.integer({ min: 1, max: 10 }),
    connectivity: fc.constantFrom(4, 8),
  });
}

function structuringElementOptionsArbitrary(): fc.Arbitrary<StructuringElementOptions> {
  return fc.record({
    shape: fc.constantFrom("square", "disk", "cross"),
    radius: fc.integer({ min: 0, max: 2 }),
  });
}

function morphologyOptionsArbitrary(): fc.Arbitrary<MorphologyOptions> {
  return fc.record({
    opening: fc.option(structuringElementOptionsArbitrary(), { nil: undefined }),
    closing: fc.option(structuringElementOptionsArbitrary(), { nil: undefined }),
  });
}

function assertFloat32ArrayInRange(data: Float32Array): void {
  for (const value of data) {
    expect(Number.isFinite(value)).toBe(true);
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThanOrEqual(1);
  }
}

function assertAlphaChannelInvariant(alpha: AlphaChannelData): void {
  expect(Number.isInteger(alpha.width)).toBe(true);
  expect(alpha.width).toBeGreaterThan(0);
  expect(Number.isInteger(alpha.height)).toBe(true);
  expect(alpha.height).toBeGreaterThan(0);
  expect(alpha.channels).toBe(1);
  expect(alpha.format).toBe("alpha");
  expect(alpha.data).toBeInstanceOf(Float32Array);
  expect(alpha.data.length).toBe(alpha.width * alpha.height);
  assertFloat32ArrayInRange(alpha.data);
}

/**
 * Documented idempotent pipeline configuration:
 * thresholding -> noise removal -> morphological closing.
 */
const IDEMPOTENT_CONFIG = {
  threshold: { alphaLow: 0.05, alphaHigh: 0.95 },
  noiseRemoval: { maxArtifactSize: 3, connectivity: 4 as const },
  morphology: { closing: { shape: "square" as const, radius: 1 } },
};

describe("cleanup property-based invariants", () => {
  it("determinism: identical inputs produce bit-identical outputs", () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 8 })
          .chain((width) =>
            fc
              .integer({ min: 1, max: 8 })
              .chain((height) =>
                alphaArbitrary(width, height).map((alpha) => ({ alpha, width, height })),
              ),
          ),
        ({ alpha }) => {
          const resultA = cleanup({ alpha, ...IDEMPOTENT_CONFIG });
          const resultB = cleanup({ alpha, ...IDEMPOTENT_CONFIG });
          expect(resultA.alpha.data).toEqual(resultB.alpha.data);
          expect(resultA.alpha.width).toBe(resultB.alpha.width);
          expect(resultA.alpha.height).toBe(resultB.alpha.height);
        },
      ),
    );
  });

  it("idempotence: cleanup(cleanup(x)) equals cleanup(x) for the documented configuration", () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 8 })
          .chain((width) =>
            fc
              .integer({ min: 1, max: 8 })
              .chain((height) =>
                alphaArbitrary(width, height).map((alpha) => ({ alpha, width, height })),
              ),
          ),
        ({ alpha }) => {
          const once = cleanup({ alpha, ...IDEMPOTENT_CONFIG });
          const twice = cleanup({ alpha: once.alpha, ...IDEMPOTENT_CONFIG });
          expect(twice.alpha.data).toEqual(once.alpha.data);
        },
      ),
    );
  });

  it("alpha values remain within [0, 1] after cleanup", () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 8 })
          .chain((width) =>
            fc
              .integer({ min: 1, max: 8 })
              .chain((height) =>
                alphaArbitrary(width, height).map((alpha) => ({ alpha, width, height })),
              ),
          ),
        ({ alpha }) => {
          const result = cleanup({ alpha, ...IDEMPOTENT_CONFIG });
          assertFloat32ArrayInRange(result.alpha.data);
        },
      ),
    );
  });

  it("cleanup preserves alpha channel dimensions and buffer size", () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 8 })
          .chain((width) =>
            fc
              .integer({ min: 1, max: 8 })
              .chain((height) =>
                alphaArbitrary(width, height).map((alpha) => ({ alpha, width, height })),
              ),
          ),
        ({ alpha, width, height }) => {
          const result = cleanup({ alpha, ...IDEMPOTENT_CONFIG });
          expect(result.alpha.width).toBe(width);
          expect(result.alpha.height).toBe(height);
          expect(result.alpha.data.length).toBe(width * height);
        },
      ),
    );
  });

  it("cleanup does not mutate its input alpha buffer", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 8 }).chain((width) =>
          fc.integer({ min: 1, max: 8 }).chain((height) =>
            alphaArbitrary(width, height).map((alpha) => {
              const original = new Float32Array(alpha.data);
              return { alpha, original };
            }),
          ),
        ),
        ({ alpha, original }) => {
          cleanup({ alpha, ...IDEMPOTENT_CONFIG });
          expect(alpha.data).toEqual(original);
        },
      ),
    );
  });

  it("alpha thresholding is idempotent", () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 8 })
          .chain((width) =>
            fc
              .integer({ min: 1, max: 8 })
              .chain((height) =>
                fc
                  .tuple(alphaArbitrary(width, height), alphaThresholdOptionsArbitrary())
                  .map(([alpha, options]) => ({ alpha, options })),
              ),
          ),
        ({ alpha, options }) => {
          const once = applyAlphaThresholding(alpha, options);
          const twice = applyAlphaThresholding(once, options);
          expect(twice.data).toEqual(once.data);
        },
      ),
    );
  });

  it("alpha thresholding preserves alpha channel invariants", () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 8 })
          .chain((width) =>
            fc
              .integer({ min: 1, max: 8 })
              .chain((height) =>
                fc
                  .tuple(alphaArbitrary(width, height), alphaThresholdOptionsArbitrary())
                  .map(([alpha, options]) => ({ alpha, options })),
              ),
          ),
        ({ alpha, options }) => {
          const result = applyAlphaThresholding(alpha, options);
          assertAlphaChannelInvariant(result);
        },
      ),
    );
  });

  it("noise removal is idempotent", () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 8 })
          .chain((width) =>
            fc
              .integer({ min: 1, max: 8 })
              .chain((height) =>
                fc
                  .tuple(alphaArbitrary(width, height), noiseRemovalOptionsArbitrary())
                  .map(([alpha, options]) => ({ alpha, options })),
              ),
          ),
        ({ alpha, options }) => {
          const once = applyNoiseRemoval(alpha, options);
          const twice = applyNoiseRemoval(once, options);
          expect(twice.data).toEqual(once.data);
        },
      ),
    );
  });

  it("noise removal preserves alpha channel invariants", () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 8 })
          .chain((width) =>
            fc
              .integer({ min: 1, max: 8 })
              .chain((height) =>
                fc
                  .tuple(alphaArbitrary(width, height), noiseRemovalOptionsArbitrary())
                  .map(([alpha, options]) => ({ alpha, options })),
              ),
          ),
        ({ alpha, options }) => {
          const result = applyNoiseRemoval(alpha, options);
          assertAlphaChannelInvariant(result);
        },
      ),
    );
  });

  it("morphological opening is idempotent", () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 8 })
          .chain((width) =>
            fc
              .integer({ min: 1, max: 8 })
              .chain((height) =>
                fc
                  .tuple(alphaArbitrary(width, height), structuringElementOptionsArbitrary())
                  .map(([alpha, options]) => ({ alpha, options })),
              ),
          ),
        ({ alpha, options }) => {
          const once = applyMorphologicalOpening(alpha, options);
          const twice = applyMorphologicalOpening(once, options);
          expect(twice.data).toEqual(once.data);
        },
      ),
    );
  });

  it("morphological closing is idempotent", () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 8 })
          .chain((width) =>
            fc
              .integer({ min: 1, max: 8 })
              .chain((height) =>
                fc
                  .tuple(alphaArbitrary(width, height), structuringElementOptionsArbitrary())
                  .map(([alpha, options]) => ({ alpha, options })),
              ),
          ),
        ({ alpha, options }) => {
          const once = applyMorphologicalClosing(alpha, options);
          const twice = applyMorphologicalClosing(once, options);
          expect(twice.data).toEqual(once.data);
        },
      ),
    );
  });

  it("morphological operations preserve alpha channel invariants", () => {
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 8 })
          .chain((width) =>
            fc
              .integer({ min: 1, max: 8 })
              .chain((height) =>
                fc
                  .tuple(alphaArbitrary(width, height), morphologyOptionsArbitrary())
                  .map(([alpha, options]) => ({ alpha, options })),
              ),
          ),
        ({ alpha, options }) => {
          const result = cleanup({ alpha, morphology: options });
          assertAlphaChannelInvariant(result.alpha);
        },
      ),
    );
  });
});
