import { describe, expect, it } from "vitest";
import {
  assertImagesValid,
  DimensionValidationError,
  MetadataValidationError,
  validateImages,
} from "../../src/validation/index.js";
import { createImageData } from "./test-image.js";

describe("validateImages", () => {
  it("returns a valid result for two matching images", () => {
    const a = createImageData({ width: 2, height: 2 });
    const b = createImageData({ width: 2, height: 2 });
    const result = validateImages(a, b);
    expect(result.isValid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("aggregates metadata issues from both images", () => {
    const a = createImageData({ width: 2, height: 2, channels: 3 });
    const b = createImageData({ width: 2, height: 2, format: "rgb8" });
    const result = validateImages(a, b);
    expect(result.isValid).toBe(false);
    expect(result.issues.every((issue) => issue.validator === "metadata")).toBe(true);
    expect(result.issues.length).toBeGreaterThanOrEqual(2);
  });

  it("aggregates dimension issues", () => {
    const a = createImageData({ width: 2, height: 2 });
    const b = createImageData({ width: 3, height: 4 });
    const result = validateImages(a, b);
    expect(result.isValid).toBe(false);
    expect(result.issues.every((issue) => issue.validator === "dimensions")).toBe(true);
    expect(result.issues).toHaveLength(2);
  });

  it("aggregates both metadata and dimension issues", () => {
    const a = createImageData({ width: 0, height: 2 });
    const b = createImageData({ width: 3, height: 2 });
    const result = validateImages(a, b);
    expect(result.isValid).toBe(false);
    expect(result.issues.some((issue) => issue.validator === "metadata")).toBe(true);
    expect(result.issues.some((issue) => issue.validator === "dimensions")).toBe(true);
  });
});

describe("assertImagesValid", () => {
  it("does not throw for valid images", () => {
    const a = createImageData({ width: 2, height: 2 });
    const b = createImageData({ width: 2, height: 2 });
    expect(() => assertImagesValid(a, b)).not.toThrow();
  });

  it("throws DimensionValidationError for dimension mismatches", () => {
    const a = createImageData({ width: 2, height: 2 });
    const b = createImageData({ width: 3, height: 2 });
    expect(() => assertImagesValid(a, b)).toThrow(DimensionValidationError);
  });

  it("throws MetadataValidationError for metadata issues", () => {
    const a = createImageData({ width: 0, height: 2 });
    const b = createImageData({ width: 2, height: 2 });
    expect(() => assertImagesValid(a, b)).toThrow(MetadataValidationError);
  });

  it("throws MetadataValidationError when metadata and dimensions both fail", () => {
    const a = createImageData({ width: 0, height: 2 });
    const b = createImageData({ width: 3, height: 4 });
    expect(() => assertImagesValid(a, b)).toThrow(MetadataValidationError);
  });
});
