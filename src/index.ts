export const VERSION = "0.9.0";

export { loadImage } from "./io/index.js";
export type { ImageData, LoadImageOptions } from "./io/index.js";
export { ImageLoadError } from "./io/index.js";

export { srgbToLinear, linearToSrgb } from "./color/index.js";
export type { LinearImageData } from "./color/index.js";

export { reconstructPipeline } from "./pipeline/index.js";
export { PipelineError } from "./pipeline/index.js";
export type {
  ReconstructPipelineOptions,
  ReconstructPipelineResult,
  ReconstructPipelineCleanupOptions,
} from "./pipeline/index.js";

export {
  validateImages,
  assertImagesValid,
  validateImageMetadata,
  validateImageDimensions,
  ValidationError,
  MetadataValidationError,
  DimensionValidationError,
  measureBackgroundColor,
  validateBackgroundColors,
  assertBackgroundColorsValid,
  BackgroundMismatchError,
  DEFAULT_BACKGROUND_BORDER_WIDTH,
  DEFAULT_BACKGROUND_MISMATCH_THRESHOLD,
} from "./validation/index.js";

export type {
  ValidationIssue,
  ValidationResult,
  MeasuredBackgroundColor,
  BackgroundValidationOptions,
  BackgroundValidationResult,
  BackgroundMismatchContext,
} from "./validation/index.js";

export { reconstructAlpha } from "./reconstruction/index.js";
export { AlphaReconstructionError } from "./reconstruction/index.js";
export type {
  ReconstructAlphaOptions,
  AlphaChannelData,
  ReconstructionInput,
} from "./reconstruction/index.js";

export { reconstructForeground } from "./reconstruction/index.js";
export { ForegroundReconstructionError } from "./reconstruction/index.js";
export type { ReconstructForegroundOptions, ForegroundImageData } from "./reconstruction/index.js";

export { cleanup } from "./cleanup/index.js";
export { CleanupError } from "./cleanup/index.js";
export {
  decontaminateForeground,
  DEFAULT_DECONTAMINATION_STRENGTH,
  DEFAULT_DECONTAMINATION_DISTANCE_THRESHOLD,
} from "./cleanup/index.js";
export type {
  CleanupOptions,
  CleanupResult,
  AlphaThresholdOptions,
  NoiseRemovalOptions,
  MorphologyOptions,
  StructuringElementOptions,
  StructuringElementShape,
  Connectivity,
  ColorDecontaminationOptions,
} from "./cleanup/index.js";

export { exportPng } from "./export/index.js";
export { ExportError } from "./export/index.js";
export type { ExportPngOptions, ExportResult } from "./export/index.js";

export { analyzeBackground } from "./refinement/index.js";
export type {
  BackgroundAnalysisOptions,
  BackgroundAnalysisResult,
  BackgroundAnalysisStrategy,
} from "./refinement/index.js";

export { trimTransparentBorders } from "./trim/index.js";
export { TrimError } from "./trim/index.js";
export {
  DEFAULT_TRIM_ALPHA_THRESHOLD,
  type TrimRect,
  type TrimTransparentBordersOptions,
  type TrimTransparentBordersResult,
} from "./trim/index.js";
