import type { ImageData } from "../io/index.js";
import {
  DimensionValidationError,
  MetadataValidationError,
  ValidationError,
} from "./validation-errors.js";
import type { ValidationIssue, ValidationResult } from "./validation-types.js";
import { validateImageDimensions } from "./dimension-validator.js";
import { validateImageMetadata } from "./metadata-validator.js";

/**
 * Validate a pair of images for metadata consistency and dimension compatibility.
 *
 * Returns a structured result with all discovered issues. This function never
 * modifies the input images.
 *
 * @param a - First image.
 * @param b - Second image.
 * @returns Structured validation result.
 */
export function validateImages(a: ImageData, b: ImageData): ValidationResult {
  const issues: ValidationIssue[] = [
    ...validateImageMetadata(a),
    ...validateImageMetadata(b),
    ...validateImageDimensions(a, b),
  ];

  return {
    isValid: issues.length === 0,
    issues,
  };
}

/**
 * Assert that a pair of images is valid.
 *
 * Throws a specific error type when validation fails:
 * - {@link DimensionValidationError} for dimension mismatches.
 * - {@link MetadataValidationError} for metadata issues.
 * - {@link ValidationError} for any other failure.
 *
 * @param a - First image.
 * @param b - Second image.
 * @throws {ValidationError} when validation fails.
 */
export function assertImagesValid(a: ImageData, b: ImageData): void {
  const result = validateImages(a, b);
  if (result.isValid) {
    return;
  }

  const metadataIssues = result.issues.filter((issue) => issue.validator === "metadata");
  const dimensionIssues = result.issues.filter((issue) => issue.validator === "dimensions");

  if (metadataIssues.length > 0) {
    throw new MetadataValidationError("Image metadata is invalid", {
      issues: metadataIssues,
    });
  }

  if (dimensionIssues.length > 0) {
    throw new DimensionValidationError("Image dimensions are invalid", {
      issues: dimensionIssues,
    });
  }

  throw new ValidationError("Image validation failed", {
    issues: result.issues,
  });
}
