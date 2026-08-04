/**
 * Background color resolution for the `reconstruct` command.
 *
 * Backgrounds are either declared explicitly by the user (sRGB colors, which
 * are converted to linear RGB through the public `srgbToLinear` API) or
 * detected automatically from the image borders through the public
 * `analyzeBackground` API. All library access happens exclusively through the
 * compiled public entry point (`../../dist/index.js`).
 */

import { analyzeBackground, loadImage, srgbToLinear } from "../../../dist/index.js";
import type { BackgroundAnalysisResult } from "../../../dist/index.js";
import type {
  ReconstructDecontaminationOptions,
  ValidatedReconstructOptions,
} from "../parse/args.js";
import type { SrgbColor } from "../parse/validate.js";

export type LinearColor = readonly [number, number, number];

export interface ResolvedBackgrounds {
  readonly source: "auto" | "declared";
  readonly backgroundA: LinearColor;
  readonly backgroundB: LinearColor;
  readonly analysisA?: BackgroundAnalysisResult;
  readonly analysisB?: BackgroundAnalysisResult;
  readonly decontaminationBackground?: LinearColor;
}

export interface ResolvedAutoBackgrounds extends ResolvedBackgrounds {
  readonly source: "auto";
  readonly analysisA: BackgroundAnalysisResult;
  readonly analysisB: BackgroundAnalysisResult;
}

/**
 * Convert an sRGB 0-255 color to linear RGB using the public API.
 */
export function toLinearSrgb(srgb: SrgbColor): LinearColor {
  const imageData = {
    width: 1,
    height: 1,
    channels: 4,
    format: "rgba8" as const,
    data: new Uint8Array([srgb.r, srgb.g, srgb.b, 255]),
    path: "",
  };
  const linear = srgbToLinear(imageData);
  return [linear.data[0], linear.data[1], linear.data[2]];
}

/**
 * Resolve backgrounds from explicit `--background-a` / `--background-b` flags.
 */
export function resolveDeclaredBackgrounds(
  options: ValidatedReconstructOptions,
  decontamination: ReconstructDecontaminationOptions | undefined,
): ResolvedBackgrounds {
  if (options.backgroundA === undefined || options.backgroundB === undefined) {
    throw new Error("Declared backgrounds were requested without both colors.");
  }

  return {
    source: "declared",
    backgroundA: toLinearSrgb(options.backgroundA),
    backgroundB: toLinearSrgb(options.backgroundB),
    decontaminationBackground:
      decontamination !== undefined ? toLinearSrgb(decontamination.background) : undefined,
  };
}

/**
 * Resolve backgrounds automatically from the image borders.
 */
export async function resolveAutoBackgrounds(
  options: ValidatedReconstructOptions,
  decontamination: ReconstructDecontaminationOptions | undefined,
): Promise<ResolvedAutoBackgrounds> {
  const imageA = await loadImage(options.inputA);
  const imageB = await loadImage(options.inputB);

  const analysisA = analyzeBackground(imageA, { strategy: options.strategy });
  const analysisB = analyzeBackground(imageB, { strategy: options.strategy });

  return {
    source: "auto",
    backgroundA: analysisA.background,
    backgroundB: analysisB.background,
    analysisA,
    analysisB,
    decontaminationBackground:
      decontamination !== undefined ? toLinearSrgb(decontamination.background) : undefined,
  };
}
