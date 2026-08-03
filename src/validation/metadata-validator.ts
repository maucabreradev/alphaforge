import type { ImageData } from "../io/index.js";
import type { ValidationIssue } from "./validation-types.js";

/**
 * Validate the metadata of a single normalized image.
 *
 * Checks that the image has positive integer dimensions, four RGBA8 channels,
 * the expected pixel format, and a pixel buffer that matches the declared size.
 *
 * @param image - The image to validate.
 * @returns A list of validation issues. Empty when the image is valid.
 */
export function validateImageMetadata(image: ImageData): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!Number.isInteger(image.width) || image.width <= 0) {
    issues.push({
      code: "METADATA_INVALID_WIDTH",
      message: `Image width must be a positive integer, got ${image.width}`,
      severity: "error",
      validator: "metadata",
    });
  }

  if (!Number.isInteger(image.height) || image.height <= 0) {
    issues.push({
      code: "METADATA_INVALID_HEIGHT",
      message: `Image height must be a positive integer, got ${image.height}`,
      severity: "error",
      validator: "metadata",
    });
  }

  if (image.channels !== 4) {
    issues.push({
      code: "METADATA_INVALID_CHANNELS",
      message: `Image must have exactly 4 channels (RGBA8), got ${image.channels}`,
      severity: "error",
      validator: "metadata",
    });
  }

  if (image.format !== "rgba8") {
    issues.push({
      code: "METADATA_INVALID_FORMAT",
      message: `Image must be in rgba8 format, got ${image.format}`,
      severity: "error",
      validator: "metadata",
    });
  }

  const expectedSize = image.width * image.height * image.channels;
  if (image.data.length !== expectedSize) {
    issues.push({
      code: "METADATA_BUFFER_SIZE_MISMATCH",
      message: `Pixel buffer size ${image.data.length} does not match expected size ${expectedSize} for ${image.width}x${image.height}x${image.channels}`,
      severity: "error",
      validator: "metadata",
    });
  }

  return issues;
}
