/**
 * `alphaforge analyze` - estimate the background color of an image border.
 */

import { analyzeBackground, linearToSrgb, loadImage } from "../../../dist/index.js";
import type { ValidatedAnalyzeOptions } from "../parse/args.js";
import type { LinearColor } from "../options/background.js";

function formatLinearColor(color: LinearColor): string {
  return color.map((value) => value.toFixed(6)).join(", ");
}

function toSrgbString(color: LinearColor): string {
  const linear = {
    width: 1,
    height: 1,
    channels: 4,
    format: "linear-rgba8" as const,
    data: new Float32Array([color[0], color[1], color[2], 1]),
    path: "",
  };
  const srgb = linearToSrgb(linear);
  return `${srgb.data[0]}, ${srgb.data[1]}, ${srgb.data[2]}`;
}

/**
 * Run the analyze command.
 *
 * Public library errors (ImageLoadError, ValidationError, ...) propagate to
 * the error renderer unmapped so users receive their documented messages.
 */
export async function runAnalyze(values: ValidatedAnalyzeOptions): Promise<number> {
  const image = await loadImage(values.input);

  const analysis = analyzeBackground(image, {
    strategy: values.strategy,
    ...(values.borderWidth !== undefined ? { borderWidth: values.borderWidth } : {}),
    ...(values.histogramBins !== undefined ? { histogramBins: values.histogramBins } : {}),
  });

  if (values.quiet) {
    process.stdout.write(`${toSrgbString(analysis.background)}\n`);
    return 0;
  }

  if (values.verbose) {
    process.stdout.write(
      [
        `Background analysis (${analysis.strategy}):`,
        `  Linear RGB: ${formatLinearColor(analysis.background)}`,
        `  sRGB 8-bit: ${toSrgbString(analysis.background)}`,
        `  Confidence: ${analysis.confidence.toFixed(4)}`,
        `  Reliability: ${analysis.isReliable ? "reliable" : "unreliable"}`,
        `  Sample count: ${analysis.sampleCount}`,
        `  Variance: ${analysis.variance.map((v) => v.toFixed(6)).join(", ")}`,
        `  Range: ${analysis.range.map((v) => v.toFixed(6)).join(", ")}`,
        ...(analysis.concerns.length > 0
          ? [`  Concerns:`, ...analysis.concerns.map((concern) => `    - ${concern}`)]
          : []),
        "",
      ].join("\n"),
    );
    return 0;
  }

  process.stdout.write(
    `Background linear RGB: ${formatLinearColor(analysis.background)} (sRGB ${toSrgbString(
      analysis.background,
    )}, confidence ${analysis.confidence.toFixed(4)})\n`,
  );
  return 0;
}
