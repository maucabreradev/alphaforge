import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { exportPng, reconstructPipeline } from "../../dist/index.js";

/**
 * Color decontamination example.
 *
 * This example shows how to remove background color spill from semi-transparent
 * foreground edges using the colorDecontamination cleanup stage.
 *
 * Before running:
 *   pnpm build
 *   place two observations named observation-a.png and observation-b.png in this directory
 *
 * Usage:
 *   cd examples/color-decontamination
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
    colorDecontamination: {
      strength: 0.5,
      distanceThreshold: 0.2,
      backgroundA,
      backgroundB,
    },
  },
});

await exportPng({ alpha, foreground, path: outputPath });

console.log(`Reconstructed ${alpha.width}x${alpha.height} image with color decontamination`);
console.log(`Wrote transparent PNG to ${outputPath}`);
console.log("Background color spill has been reduced along semi-transparent edges.");
