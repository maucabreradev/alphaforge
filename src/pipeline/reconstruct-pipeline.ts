import { loadImage } from "../io/index.js";
import { assertImagesValid, assertBackgroundColorsValid } from "../validation/index.js";
import { srgbToLinear } from "../color/index.js";
import { reconstructAlpha, reconstructForeground } from "../reconstruction/index.js";
import { cleanup } from "../cleanup/index.js";
import { trimTransparentBorders } from "../trim/index.js";
import { PipelineError } from "./pipeline-errors.js";
import type { ReconstructPipelineOptions, ReconstructPipelineResult } from "./pipeline-types.js";

/**
 * Run the complete reconstruction pipeline.
 *
 * Orchestrates the existing modules in order:
 *
 *   loadImage(A) + loadImage(B)
 *   → assertImagesValid
 *   → srgbToLinear
 *   → reconstructAlpha
 *   → reconstructForeground
 *   → cleanup (optional)
 *   → { alpha, foreground }
 *
 * Both observations and their backgrounds are passed equally to the foreground
 * reconstruction stage. Swapping the order of the observations (and their
 * corresponding backgrounds) does not change the output.
 *
 * The pipeline does not implement any algorithm itself. It only coordinates
 * execution and propagates configuration.
 *
 * @param options - Input paths, background colors, and optional cleanup config.
 * @returns The reconstructed alpha channel and foreground image.
 * @throws PipelineError when any stage fails.
 */
export async function reconstructPipeline(
  options: ReconstructPipelineOptions,
): Promise<ReconstructPipelineResult> {
  try {
    const [imageA, imageB] = await Promise.all([
      loadImage(options.observationAPath),
      loadImage(options.observationBPath),
    ]);

    assertImagesValid(imageA, imageB);

    if (options.backgroundValidation !== undefined) {
      assertBackgroundColorsValid({
        imageA,
        imageB,
        backgroundA: options.backgroundA,
        backgroundB: options.backgroundB,
        borderWidth: options.backgroundValidation.borderWidth,
        threshold: options.backgroundValidation.threshold,
      });
    }

    const linearA = srgbToLinear(imageA);
    const linearB = srgbToLinear(imageB);

    const alpha = reconstructAlpha({
      input1: { observation: linearA, background: options.backgroundA },
      input2: { observation: linearB, background: options.backgroundB },
    });

    const foreground = reconstructForeground({
      inputs: [
        { observation: linearA, background: options.backgroundA },
        { observation: linearB, background: options.backgroundB },
      ],
      alpha,
    });

    let currentAlpha = alpha;
    let currentForeground = foreground;

    if (options.cleanup !== undefined) {
      const cleanupResult = cleanup({
        alpha: currentAlpha,
        foreground: currentForeground,
        threshold: options.cleanup.threshold,
        noiseRemoval: options.cleanup.noiseRemoval,
        alphaMedianFilter: options.cleanup.alphaMedianFilter,
        morphology: options.cleanup.morphology,
        colorDecontamination: options.cleanup.colorDecontamination,
      });
      currentAlpha = cleanupResult.alpha;
      currentForeground = cleanupResult.foreground ?? currentForeground;
    }

    if (options.trim !== undefined) {
      const trimResult = trimTransparentBorders({
        alpha: currentAlpha,
        foreground: currentForeground,
        alphaThreshold: options.trim.alphaThreshold,
      });
      return {
        alpha: trimResult.alpha,
        foreground: trimResult.foreground,
        crop: trimResult.crop,
      };
    }

    return { alpha: currentAlpha, foreground: currentForeground };
  } catch (error) {
    throw new PipelineError("Reconstruction pipeline failed", { cause: error });
  }
}
