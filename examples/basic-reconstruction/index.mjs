import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { exportPng, reconstructPipeline } from "../../dist/index.js";

/**
 * Basic reconstruction example.
 *
 * This is the simplest possible AlphaForge workflow: load two observations of
 * the same foreground rendered over different known backgrounds, reconstruct the
 * alpha channel and foreground colors, and export a transparent PNG.
 *
 * Before running:
 *   pnpm build
 *   place two observations named observation-a.png and observation-b.png in this directory
 *
 * Usage:
 *   cd examples/basic-reconstruction
 *   node index.mjs
 */

const __dirname = dirname(fileURLToPath(import.meta.url));

const observationAPath = join(__dirname, "observation-a.png");
const observationBPath = join(__dirname, "observation-b.png");
const outputPath = join(__dirname, "output.png");

// Pure white and pure black backgrounds in linear RGB space.
// In a real project these values should match the actual rendered backgrounds.
const backgroundA = [1, 1, 1];
const backgroundB = [0, 0, 0];

const { alpha, foreground } = await reconstructPipeline({
  observationAPath,
  observationBPath,
  backgroundA,
  backgroundB,
});

await exportPng({ alpha, foreground, path: outputPath });

console.log(`Reconstructed ${alpha.width}x${alpha.height} image`);
console.log(`Wrote transparent PNG to ${outputPath}`);
