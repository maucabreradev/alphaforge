export { cleanup } from "./cleanup.js";
export { CleanupError } from "./cleanup-errors.js";
export type {
  AlphaMedianFilterOptions,
  AlphaThresholdOptions,
  CleanupOptions,
  CleanupResult,
  ColorDecontaminationOptions,
  Connectivity,
  MorphologyOptions,
  NoiseRemovalOptions,
  StructuringElementOptions,
  StructuringElementShape,
} from "./cleanup-types.js";

export {
  DEFAULT_DECONTAMINATION_DISTANCE_THRESHOLD,
  DEFAULT_DECONTAMINATION_STRENGTH,
  decontaminateForeground,
} from "./color-decontamination.js";
