import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import {
  analyzeBackground,
  DEFAULT_BACKGROUND_ANALYSIS_RELIABILITY_THRESHOLD,
} from "../../src/refinement/background-analysis.js";
import { createImageData } from "./test-image.js";

function isFiniteNumber(value: number): boolean {
  return Number.isFinite(value) && !Number.isNaN(value);
}

describe("analyzeBackground properties", () => {
  it("is deterministic for identical inputs", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 16 }),
        fc.integer({ min: 1, max: 16 }),
        fc.uint8Array({ minLength: 0, maxLength: 16 * 16 * 4 }),
        (width, height, data) => {
          const expectedSize = width * height * 4;

          if (data.length !== expectedSize) {
            return true;
          }

          const image = createImageData({ width, height, data });
          const resultA = analyzeBackground(image);
          const resultB = analyzeBackground(image);

          expect(resultA).toEqual(resultB);
        },
      ),
      { numRuns: 200 },
    );
  });

  it("does not mutate the input buffer", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 16 }),
        fc.integer({ min: 1, max: 16 }),
        fc.uint8Array({ minLength: 0, maxLength: 16 * 16 * 4 }),
        (width, height, data) => {
          const expectedSize = width * height * 4;

          if (data.length !== expectedSize) {
            return true;
          }

          const image = createImageData({ width, height, data });
          const original = new Uint8Array(image.data);

          analyzeBackground(image);

          expect(image.data).toEqual(original);
        },
      ),
      { numRuns: 200 },
    );
  });

  it("produces valid numerical ranges for all valid inputs", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 16 }),
        fc.integer({ min: 1, max: 16 }),
        fc.uint8Array({ minLength: 0, maxLength: 16 * 16 * 4 }),
        (width, height, data) => {
          const expectedSize = width * height * 4;

          if (data.length !== expectedSize) {
            return true;
          }

          const image = createImageData({ width, height, data });
          const result = analyzeBackground(image);

          for (const channel of result.background) {
            expect(channel).toBeGreaterThanOrEqual(0);
            expect(channel).toBeLessThanOrEqual(1);
            expect(isFiniteNumber(channel)).toBe(true);
          }

          for (const channel of result.variance) {
            expect(channel).toBeGreaterThanOrEqual(0);
            expect(channel).toBeLessThanOrEqual(0.25);
            expect(isFiniteNumber(channel)).toBe(true);
          }

          for (const channel of result.range) {
            expect(channel).toBeGreaterThanOrEqual(0);
            expect(channel).toBeLessThanOrEqual(1);
            expect(isFiniteNumber(channel)).toBe(true);
          }

          expect(result.confidence).toBeGreaterThanOrEqual(0);
          expect(result.confidence).toBeLessThanOrEqual(1);
          expect(isFiniteNumber(result.confidence)).toBe(true);

          expect(result.sampleCount).toBeGreaterThan(0);
          expect(result.sampleCount).toBeLessThanOrEqual(expectedSize);

          expect(result.isReliable).toBe(
            result.confidence >= DEFAULT_BACKGROUND_ANALYSIS_RELIABILITY_THRESHOLD,
          );
        },
      ),
      { numRuns: 200 },
    );
  });

  it("reports zero variance for uniform images", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 16 }),
        fc.integer({ min: 1, max: 16 }),
        fc.integer({ min: 0, max: 255 }),
        fc.integer({ min: 0, max: 255 }),
        fc.integer({ min: 0, max: 255 }),
        (width, height, r, g, b) => {
          const data = new Uint8Array(width * height * 4);

          for (let i = 0; i < width * height; i += 1) {
            data[i * 4] = r;
            data[i * 4 + 1] = g;
            data[i * 4 + 2] = b;
            data[i * 4 + 3] = 255;
          }

          const image = createImageData({ width, height, data });
          const result = analyzeBackground(image);

          expect(result.variance[0]).toBeCloseTo(0, 10);
          expect(result.variance[1]).toBeCloseTo(0, 10);
          expect(result.variance[2]).toBeCloseTo(0, 10);
          expect(result.range).toEqual([0, 0, 0]);
          expect(result.background[0]).toBeCloseTo(
            r / 255 <= 0.04045 ? r / 255 / 12.92 : ((r / 255 + 0.055) / 1.055) ** 2.4,
            10,
          );
          expect(result.background[1]).toBeCloseTo(
            g / 255 <= 0.04045 ? g / 255 / 12.92 : ((g / 255 + 0.055) / 1.055) ** 2.4,
            10,
          );
          expect(result.background[2]).toBeCloseTo(
            b / 255 <= 0.04045 ? b / 255 / 12.92 : ((b / 255 + 0.055) / 1.055) ** 2.4,
            10,
          );
        },
      ),
      { numRuns: 200 },
    );
  });
});
