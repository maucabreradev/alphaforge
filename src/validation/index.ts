export { validateImageMetadata } from "./metadata-validator.js";
export { validateImageDimensions } from "./dimension-validator.js";
export { validateImages, assertImagesValid } from "./validate-images.js";
export type { ValidationIssue, ValidationResult } from "./validation-types.js";
export {
  ValidationError,
  MetadataValidationError,
  DimensionValidationError,
} from "./validation-errors.js";
export {
  measureBackgroundColor,
  validateBackgroundColors,
  assertBackgroundColorsValid,
  DEFAULT_BACKGROUND_BORDER_WIDTH,
  DEFAULT_BACKGROUND_MISMATCH_THRESHOLD,
} from "./background-validation.js";
export type {
  MeasuredBackgroundColor,
  BackgroundValidationOptions,
  BackgroundValidationResult,
} from "./background-validation.js";
export { BackgroundMismatchError } from "./background-errors.js";
export type { BackgroundMismatchContext } from "./background-errors.js";
