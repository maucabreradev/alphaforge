import type { ImageData } from "../io/index.js";
import type { ValidationIssue } from "./validation-types.js";

/**
 * Validate that two images have matching dimensions.
 *
 * @param a - First image.
 * @param b - Second image.
 * @returns A list of validation issues. Empty when dimensions match.
 */
export function validateImageDimensions(a: ImageData, b: ImageData): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (a.width !== b.width) {
    issues.push({
      code: "DIMENSION_WIDTH_MISMATCH",
      message: `Image widths do not match: ${a.width} vs ${b.width}`,
      severity: "error",
      validator: "dimensions",
    });
  }

  if (a.height !== b.height) {
    issues.push({
      code: "DIMENSION_HEIGHT_MISMATCH",
      message: `Image heights do not match: ${a.height} vs ${b.height}`,
      severity: "error",
      validator: "dimensions",
    });
  }

  return issues;
}
