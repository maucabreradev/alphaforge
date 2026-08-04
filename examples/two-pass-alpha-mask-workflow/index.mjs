import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  analyzeBackground,
  exportPng,
  loadImage,
  reconstructAlpha,
  reconstructForeground,
  reconstructPipeline,
  srgbToLinear,
} from "../../dist/index.js";

/**
 * Two-pass alpha-mask background refinement example.
 *
 * This example demonstrates a two-pass workflow:
 *
 *   1. Reconstruct an initial alpha using declared or estimated backgrounds.
 *   2. Use that alpha as a mask to exclude foreground pixels from the border
 *      analysis.
 *   3. Reconstruct the final image using the refined background estimates.
 *
 * This is useful when the foreground touches the image border or when the border
 * contains contamination that would otherwise bias the background estimate.
 *
 * Before running:
 *   pnpm build
 *   place two observations named observation-a.png and observation-b.png in this directory
 *
 * Usage:
 *   cd examples/two-pass-alpha-mask-workflow
 *   node index.mjs
 */

const __dirname = dirname(fileURLToPath(import.meta.url));

const observationAPath = join(__dirname, "observation-a.png");
const observationBPath = join(__dirname, "observation-b.png");
const outputPath = join(__dirname, "output.png");

// Initial background estimates. Adjust to your actual images or use a rough guess.
const initialBackgroundA = [1, 1, 1];
const initialBackgroundB = [0, 0, 0];

const observationA = await loadImage(observationAPath);
const observationB = await loadImage(observationBPath);

const linearA = srgbToLinear(observationA);
const linearB = srgbToLinear(observationB);

// Pass 1: reconstruct an initial alpha and foreground.
const initialAlpha = reconstructAlpha({
  input1: { observation: linearA, background: initialBackgroundA },
  input2: { observation: linearB, background: initialBackgroundB },
});

const initialForeground = reconstructForeground({
  inputs: [
    { observation: linearA, background: initialBackgroundA },
    { observation: linearB, background: initialBackgroundB },
  ],
  alpha: initialAlpha,
});

// Pass 2: refine the background estimate by excluding foreground pixels.
const refinedAnalysisA = analyzeBackground(observationA, { alphaMask: initialAlpha });
const refinedAnalysisB = analyzeBackground(observationB, { alphaMask: initialAlpha });

console.log("Refined background analysis results:");
console.log(
  `  A: background=${refinedAnalysisA.background.map((v) => v.toFixed(4)).join(", ")}, confidence=${refinedAnalysisA.confidence.toFixed(4)}, reliable=${refinedAnalysisA.isReliable}`,
);
console.log(
  `  B: background=${refinedAnalysisB.background.map((v) => v.toFixed(4)).join(", ")}, confidence=${refinedAnalysisB.confidence.toFixed(4)}, reliable=${refinedAnalysisB.isReliable}`,
);

if (!refinedAnalysisA.isReliable || !refinedAnalysisB.isReliable) {
  console.warn(
    "Refined background analysis is not reliable. Consider using images with cleaner borders or explicitly declared colors.",
  );
  console.warn("Concerns A:", refinedAnalysisA.concerns);
  console.warn("Concerns B:", refinedAnalysisB.concerns);
  process.exit(1);
}

// Final reconstruction with refined backgrounds.
const { alpha, foreground } = await reconstructPipeline({
  observationAPath,
  observationBPath,
  backgroundA: refinedAnalysisA.background,
  backgroundB: refinedAnalysisB.background,
});

await exportPng({ alpha, foreground, path: outputPath });

console.log(`Reconstructed ${alpha.width}x${alpha.height} image`);
console.log(`Wrote transparent PNG to ${outputPath}`);

// Demonstrate that the initial foreground can be reused if desired.
console.log(
  `Initial foreground dimensions: ${initialForeground.width}x${initialForeground.height}`,
);
