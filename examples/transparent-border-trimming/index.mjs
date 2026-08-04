import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { exportPng, reconstructPipeline } from "../../dist/index.js";

/**
 * Transparent border trimming example.
 *
 * This example shows how to remove unused transparent margins from the
 * reconstructed output. The pipeline returns the crop rectangle so the caller
 * knows exactly which pixels were kept.
 *
 * Before running:
 *   pnpm build
 *   place two observations named observation-a.png and observation-b.png in this directory
 *
 * Usage:
 *   cd examples/transparent-border-trimming
 *   node index.mjs
 */

const __dirname = dirname(fileURLToPath(import.meta.url));

const observationAPath = join(__dirname, "observation-a.png");
const observationBPath = join(__dirname, "observation-b.png");
const outputPath = join(__dirname, "output.png");

const backgroundA = [1, 1, 1];
const backgroundB = [0, 0, 0];

const { alpha, foreground, crop } = await reconstructPipeline({
  observationAPath,
  observationBPath,
  backgroundA,
  backgroundB,
  trim: {
    alphaThreshold: 0.001,
  },
});

await exportPng({ alpha, foreground, path: outputPath });

console.log(`Reconstructed ${alpha.width}x${alpha.height} image`);
console.log(`Crop rectangle: x=${crop.x}, y=${crop.y}, width=${crop.width}, height=${crop.height}`);
console.log(`Wrote transparent PNG to ${outputPath}`);
