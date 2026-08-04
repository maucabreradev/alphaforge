/**
 * Pure mapping from validated CLI flags to public pipeline options.
 *
 * This module imports AlphaForge types only (`import type`), so the mapping is
 * fully unit-testable without a built `dist/`. The actual `ReconstructPipelineOptions`
 * values produced here are passed to the public `reconstructPipeline` function
 * by the `reconstruct` command.
 */

import type {
  AlphaChannelData,
  ForegroundImageData,
  ReconstructPipelineOptions,
} from "../../../dist/index.js";
import type { ValidatedReconstructOptions } from "../parse/args.js";
import type { ResolvedBackgrounds } from "./background.js";

/**
 * The pipeline supplies the alpha channel and foreground image to the trim
 * stage internally; it only reads `alphaThreshold` from the option object. The
 * public type still requires the image fields, so placeholders are supplied
 * here and are never read by the pipeline.
 */
const EMPTY_ALPHA: AlphaChannelData = {
  width: 0,
  height: 0,
  channels: 1,
  format: "alpha",
  data: new Float32Array(0),
};

const EMPTY_FOREGROUND: ForegroundImageData = {
  width: 0,
  height: 0,
  channels: 3,
  format: "linear-rgb",
  data: new Float32Array(0),
};

/**
 * Build the public pipeline options for a `reconstruct` invocation.
 */
export function buildPipelineOptions(
  options: ValidatedReconstructOptions,
  backgrounds: ResolvedBackgrounds,
): ReconstructPipelineOptions {
  const cleanup = buildCleanupOptions(options, backgrounds.decontaminationBackground);

  return {
    observationAPath: options.inputA,
    observationBPath: options.inputB,
    backgroundA: backgrounds.backgroundA,
    backgroundB: backgrounds.backgroundB,
    ...(cleanup !== undefined ? { cleanup } : {}),
    ...(options.trim
      ? {
          trim: {
            alpha: EMPTY_ALPHA,
            foreground: EMPTY_FOREGROUND,
            alphaThreshold: options.trimThreshold,
          },
        }
      : {}),
    ...(options.validateBackground
      ? {
          backgroundValidation: {
            ...(options.backgroundBorderWidth !== undefined
              ? { borderWidth: options.backgroundBorderWidth }
              : {}),
            ...(options.backgroundThreshold !== undefined
              ? { threshold: options.backgroundThreshold }
              : {}),
          },
        }
      : {}),
  };
}

function buildCleanupOptions(
  options: ValidatedReconstructOptions,
  decontaminationBackground: readonly [number, number, number] | undefined,
): ReconstructPipelineOptions["cleanup"] {
  const cleanup: ReconstructPipelineOptions["cleanup"] = {
    ...(options.threshold !== undefined
      ? {
          threshold: {
            alphaLow: options.threshold.alphaLow,
            alphaHigh: options.threshold.alphaHigh,
          },
        }
      : {}),
    ...(options.noiseRemoval !== undefined
      ? {
          noiseRemoval: {
            maxArtifactSize: options.noiseRemoval,
            connectivity: options.noiseConnectivity,
          },
        }
      : {}),
    ...(options.medianFilter !== undefined
      ? { alphaMedianFilter: { windowSize: options.medianFilter } }
      : {}),
    ...(options.morphology !== undefined
      ? {
          morphology: {
            ...(options.morphology.opening !== undefined
              ? { opening: options.morphology.opening }
              : {}),
            ...(options.morphology.closing !== undefined
              ? { closing: options.morphology.closing }
              : {}),
          },
        }
      : {}),
    ...(options.decontamination !== undefined && decontaminationBackground !== undefined
      ? {
          colorDecontamination: {
            background: decontaminationBackground,
            ...(options.decontamination.strength !== undefined
              ? { strength: options.decontamination.strength }
              : {}),
            ...(options.decontamination.distanceThreshold !== undefined
              ? { distanceThreshold: options.decontamination.distanceThreshold }
              : {}),
          },
        }
      : {}),
  };

  if (Object.keys(cleanup).length === 0) {
    return undefined;
  }

  return cleanup;
}

/**
 * List the cleanup stages enabled by the flags, for verbose output.
 */
export function listCleanupStages(options: ValidatedReconstructOptions): readonly string[] {
  const stages: string[] = [];

  if (options.threshold !== undefined) {
    stages.push("threshold");
  }
  if (options.noiseRemoval !== undefined) {
    stages.push("noiseRemoval");
  }
  if (options.medianFilter !== undefined) {
    stages.push("alphaMedianFilter");
  }
  if (options.morphology?.opening !== undefined) {
    stages.push("morphology (opening)");
  }
  if (options.morphology?.closing !== undefined) {
    stages.push("morphology (closing)");
  }
  if (options.decontamination !== undefined) {
    stages.push("colorDecontamination");
  }

  return stages;
}
