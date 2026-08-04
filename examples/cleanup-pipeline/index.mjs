import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { exportPng, reconstructPipeline } from "../../dist/index.js";

/**
 * Cleanup pipeline example.
 *
 * This example shows how to configure the optional cleanup stage inside the
 * reconstruction pipeline. Cleanup can remove small alpha artifacts, smooth the
 * alpha channel, and fix small edge irregularities.
 *
 * Before running:
 *   pnpm build
 *   place two observations named observation-a.png and observation-b.png in this directory
 *
 * Usage:
 *   cd examples/cleanup-pipeline
 *   node index.mjs
 */

const __dirname = dirname(fileURLToPath(import.meta.url));

const observationAPath = join(__dirname, "observation-a.png");
const observationBPath = join(__dirname, "observation-b.png");
const outputPath = join(__dirname, "output.png");

const backgroundA = [1, 1, 1];
const backgroundB = [0, 0, 0];

const { alpha, foreground } = await reconstructPipeline({
  observationAPath,
  observationBPath,
  backgroundA,
  backgroundB,
  cleanup: {
    threshold: {
      alphaLow: 0.01,
      alphaHigh: 0.99,
    },
    noiseRemoval: {
      maxArtifactSize: 4,
      connectivity: 4,
    },
    alphaMedianFilter: {
      windowSize: 3,
    },
    morphology: {
      opening: { shape: "disk", radius: 1 },
      closing: { shape: "disk", radius: 1 },
    },
  },
});

await exportPng({ alpha, foreground, path: outputPath });

console.log(`Reconstructed ${alpha.width}x${alpha.height} image with cleanup`);
console.log(`Wrote transparent PNG to ${outputPath}`);
console.log("Cleanup stages applied: threshold, noiseRemoval, alphaMedianFilter, morphology");
