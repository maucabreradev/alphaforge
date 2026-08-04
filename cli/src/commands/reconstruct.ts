/**
 * `alphaforge reconstruct` - run the full reconstruction pipeline.
 */

import { exportPng, reconstructPipeline } from "../../../dist/index.js";
import { CliProcessingError } from "../errors.js";
import type { ValidatedReconstructOptions } from "../parse/args.js";
import {
  resolveAutoBackgrounds,
  resolveDeclaredBackgrounds,
  type ResolvedBackgrounds,
} from "../options/background.js";
import { buildPipelineOptions, listCleanupStages } from "../options/map-pipeline.js";
import { buildVerboseSummary } from "../options/summary.js";

async function resolveBackgrounds(
  values: ValidatedReconstructOptions,
): Promise<ResolvedBackgrounds> {
  if (values.backgroundMode === "declared") {
    return resolveDeclaredBackgrounds(values, values.decontamination);
  }

  const resolved = await resolveAutoBackgrounds(values, values.decontamination);

  if (values.failOnUnreliableBackground) {
    const unreliable = [
      ...(resolved.analysisA.isReliable ? [] : ["A"]),
      ...(resolved.analysisB.isReliable ? [] : ["B"]),
    ];
    if (unreliable.length > 0) {
      throw new CliProcessingError(
        `Auto-detected background is unreliable for observation(s) ${unreliable.join(", ")}.`,
      );
    }
  }

  return resolved;
}

/**
 * Run the reconstruct command.
 *
 * Public library errors (ImageLoadError, ValidationError, PipelineError, ...)
 * propagate to the error renderer unmapped so callers receive their documented
 * messages and one-level cause information. Only CLI-level failures are
 * wrapped in CliProcessingError.
 */
export async function runReconstruct(values: ValidatedReconstructOptions): Promise<number> {
  const backgrounds = await resolveBackgrounds(values);

  const pipelineOptions = buildPipelineOptions(values, backgrounds);
  const result = await reconstructPipeline(pipelineOptions);

  const exportResult = await exportPng({
    foreground: result.foreground,
    alpha: result.alpha,
    path: values.output,
  });

  if (values.verbose) {
    process.stdout.write(
      buildVerboseSummary({
        source: backgrounds.source,
        strategy: values.strategy,
        backgroundA: backgrounds.backgroundA,
        backgroundB: backgrounds.backgroundB,
        confidenceA: backgrounds.analysisA?.confidence,
        confidenceB: backgrounds.analysisB?.confidence,
        cleanupStages: listCleanupStages(values),
        trimEnabled: values.trim,
        trimThreshold: values.trim ? values.trimThreshold : undefined,
        width: result.foreground.width,
        height: result.foreground.height,
        crop: result.crop,
      }),
    );
  }

  if (!values.quiet) {
    process.stdout.write(
      `Reconstructed image written to ${exportResult.path} (${exportResult.bytes} bytes)\n`,
    );
  }

  return 0;
}
