import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeBackground, exportPng, loadImage, reconstructPipeline } from "../../dist/index.js";

/**
 * Automatic background analysis example.
 *
 * This example estimates the background colors from the image borders before
 * reconstruction. It uses `analyzeBackground()` to measure the border color and
 * checks the reliability score before trusting the estimate.
 *
 * Before running:
 *   pnpm build
 *   place two observations named observation-a.png and observation-b.png in this directory
 *
 * Usage:
 *   cd examples/automatic-background-analysis
 *   node index.mjs
 */

const __dirname = dirname(fileURLToPath(import.meta.url));

const observationAPath = join(__dirname, "observation-a.png");
const observationBPath = join(__dirname, "observation-b.png");
const outputPath = join(__dirname, "output.png");

const imageA = await loadImage(observationAPath);
const imageB = await loadImage(observationBPath);

const analysisA = analyzeBackground(imageA);
const analysisB = analyzeBackground(imageB);

console.log("Background analysis results:");
console.log(
  `  A: background=${analysisA.background.map((v) => v.toFixed(4)).join(", ")}, confidence=${analysisA.confidence.toFixed(4)}, reliable=${analysisA.isReliable}`,
);
console.log(
  `  B: background=${analysisB.background.map((v) => v.toFixed(4)).join(", ")}, confidence=${analysisB.confidence.toFixed(4)}, reliable=${analysisB.isReliable}`,
);

if (!analysisA.isReliable || !analysisB.isReliable) {
  console.warn(
    "Background analysis is not reliable. Review the concerns and consider using a more uniform background.",
  );
  console.warn("Concerns A:", analysisA.concerns);
  console.warn("Concerns B:", analysisB.concerns);
  process.exit(1);
}

const { alpha, foreground } = await reconstructPipeline({
  observationAPath,
  observationBPath,
  backgroundA: analysisA.background,
  backgroundB: analysisB.background,
});

await exportPng({ alpha, foreground, path: outputPath });

console.log(`Reconstructed ${alpha.width}x${alpha.height} image`);
console.log(`Wrote transparent PNG to ${outputPath}`);
