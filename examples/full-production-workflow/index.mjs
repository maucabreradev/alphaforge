import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeBackground, exportPng, loadImage, reconstructPipeline } from "../../dist/index.js";

/**
 * Full production workflow example.
 *
 * This example combines all major AlphaForge capabilities:
 *
 *   1. Automatic background analysis with reliability checks
 *   2. Reconstruction pipeline with cleanup
 *   3. Color decontamination for halo reduction
 *   4. Transparent border trimming
 *   5. PNG export
 *
 * Before running:
 *   pnpm build
 *   place two observations named observation-a.png and observation-b.png in this directory
 *
 * Usage:
 *   cd examples/full-production-workflow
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
console.log(`  A: confidence=${analysisA.confidence.toFixed(4)}, reliable=${analysisA.isReliable}`);
console.log(`  B: confidence=${analysisB.confidence.toFixed(4)}, reliable=${analysisB.isReliable}`);

if (!analysisA.isReliable || !analysisB.isReliable) {
  console.warn(
    "Background analysis is not reliable. Review the concerns and consider improving the input images.",
  );
  console.warn("Concerns A:", analysisA.concerns);
  console.warn("Concerns B:", analysisB.concerns);
  process.exit(1);
}

const { alpha, foreground, crop } = await reconstructPipeline({
  observationAPath,
  observationBPath,
  backgroundA: analysisA.background,
  backgroundB: analysisB.background,
  cleanup: {
    threshold: {
      alphaLow: 0.01,
      alphaHigh: 0.99,
    },
    noiseRemoval: {
      maxArtifactSize: 4,
      connectivity: 4,
    },
    colorDecontamination: {
      strength: 0.5,
      distanceThreshold: 0.2,
      backgroundA: analysisA.background,
      backgroundB: analysisB.background,
    },
  },
  trim: {
    alphaThreshold: 0.001,
  },
});

await exportPng({ alpha, foreground, path: outputPath });

console.log(`Reconstructed ${alpha.width}x${alpha.height} image`);
console.log(`Crop rectangle: x=${crop.x}, y=${crop.y}, width=${crop.width}, height=${crop.height}`);
console.log(`Wrote transparent PNG to ${outputPath}`);
