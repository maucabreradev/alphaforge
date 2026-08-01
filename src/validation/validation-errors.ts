import type { ValidationIssue } from "./validation-types.js";

/**
 * Base error for all validation failures.
 *
 * Contains the full list of issues that caused the validation to fail.
 */
export class ValidationError extends Error {
  constructor(
    message: string,
    options: {
      readonly cause?: unknown;
      readonly issues?: readonly ValidationIssue[];
    } = {},
  ) {
    super(message);
    this.name = "ValidationError";
    this.cause = options.cause;
    this.issues = options.issues ?? [];
  }

  readonly cause?: unknown;
  readonly issues: readonly ValidationIssue[];
}

/**
 * Error thrown when one or both images have invalid metadata.
 */
export class MetadataValidationError extends ValidationError {
  constructor(
    message: string,
    options: {
      readonly cause?: unknown;
      readonly issues?: readonly ValidationIssue[];
    } = {},
  ) {
    super(message, options);
    this.name = "MetadataValidationError";
  }
}

/**
 * Error thrown when a pair of images have incompatible dimensions.
 */
export class DimensionValidationError extends ValidationError {
  constructor(
    message: string,
    options: {
      readonly cause?: unknown;
      readonly issues?: readonly ValidationIssue[];
    } = {},
  ) {
    super(message, options);
    this.name = "DimensionValidationError";
  }
}
