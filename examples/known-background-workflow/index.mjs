import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertBackgroundColorsValid,
  assertImagesValid,
  exportPng,
  loadImage,
  reconstructPipeline,
  srgbToLinear,
} from "../../dist/index.js";

/**
 * Known-background workflow example.
 *
 * This example shows how to explicitly validate that the declared background
 * colors match the colors measured from the image borders before running the
 * reconstruction. This catches AI-generated images that use slightly different
 * background colors than the prompt requested (for example, dark gray instead of
 * pure black).
 *
 * Before running:
 *   pnpm build
 *   place two observations named observation-a.png and observation-b.png in this directory
 *
 * Usage:
 *   cd examples/known-background-workflow
 *   node index.mjs
 */

const __dirname = dirname(fileURLToPath(import.meta.url));

const observationAPath = join(__dirname, "observation-a.png");
const observationBPath = join(__dirname, "observation-b.png");
const outputPath = join(__dirname, "output.png");

// Declared sRGB background colors. Adjust these to match your actual images.
const declaredBackgroundA = [255, 255, 255];
const declaredBackgroundB = [0, 0, 0];

function srgbToLinearColor(srgb) {
  const imageData = {
    width: 1,
    height: 1,
    channels: 4,
    format: "rgba8",
    data: new Uint8Array([srgb[0], srgb[1], srgb[2], 255]),
    path: "",
  };
  const linear = srgbToLinear(imageData);
  return [linear.data[0], linear.data[1], linear.data[2]];
}

const observationA = await loadImage(observationAPath);
const observationB = await loadImage(observationBPath);

// Validate dimensions and metadata.
assertImagesValid(observationA, observationB);

// Validate that the declared background colors match the image borders.
// This throws BackgroundMismatchError if the colors disagree.
assertBackgroundColorsValid({
  imageA: observationA,
  imageB: observationB,
  backgroundA: srgbToLinearColor(declaredBackgroundA),
  backgroundB: srgbToLinearColor(declaredBackgroundB),
});

const backgroundA = srgbToLinearColor(declaredBackgroundA);
const backgroundB = srgbToLinearColor(declaredBackgroundB);

const { alpha, foreground } = await reconstructPipeline({
  observationAPath,
  observationBPath,
  backgroundA,
  backgroundB,
});

await exportPng({ alpha, foreground, path: outputPath });

console.log(`Reconstructed ${alpha.width}x${alpha.height} image`);
console.log(`Background colors validated against image borders`);
console.log(`Wrote transparent PNG to ${outputPath}`);
