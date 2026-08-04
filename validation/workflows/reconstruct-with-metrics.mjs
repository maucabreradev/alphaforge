import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertBackgroundColorsValid,
  assertImagesValid,
  cleanup,
  exportPng,
  linearToSrgb,
  loadImage,
  reconstructAlpha,
  reconstructForeground,
  srgbToLinear,
} from "../../dist/index.js";

/**
 * Manual QA workflow for the AlphaForge reconstruction pipeline.
 *
 * Reads two observations of the same foreground over known backgrounds, runs the
 * full reconstruction, optional cleanup, and PNG export, and reports the result.
 * Optionally compares the reconstructed alpha against a reference image and
 * writes debug artifacts.
 *
 * This is a contributor-facing validation workflow, not a production CLI.
 *
 * Usage:
 *   pnpm build
 *   node validation/workflows/reconstruct-with-metrics.mjs \
 *     observation-white.png observation-black.png output.png \
 *     --reference original-reference.png --debug
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_OUTPUT_DIR = join(__dirname, "..", "..", "validation", "outputs");
const DEFAULT_WHITE = [255, 255, 255];
const DEFAULT_BLACK = [0, 0, 0];

function parseSrgb(value) {
  const parts = value.split(",").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    throw new Error(`Invalid sRGB color "${value}". Expected r,g,b with 0-255 values.`);
  }
  return parts;
}

function parseStructuringElement(value) {
  const [shape, radiusText] = value.split(",");
  const radius = Number(radiusText);
  const validShapes = ["square", "disk", "cross"];

  if (!validShapes.includes(shape)) {
    throw new Error(`Invalid shape "${shape}". Expected one of ${validShapes.join(", ")}.`);
  }
  if (!Number.isInteger(radius) || radius < 0) {
    throw new Error(`Invalid radius "${radiusText}". Expected a non-negative integer.`);
  }

  return { shape, radius };
}

function parsePositiveInteger(value) {
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) {
    throw new Error(`Invalid value "${value}". Expected a positive integer.`);
  }
  return number;
}

function parsePositiveNumber(value) {
  const number = Number(value);
  if (Number.isNaN(number) || number <= 0) {
    throw new Error(`Invalid value "${value}". Expected a positive number.`);
  }
  return number;
}

function parseArgs(argv) {
  const positional = [];
  const flags = {};

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--bgA") {
      flags.bgA = parseSrgb(argv[index + 1]);
      index += 1;
    } else if (arg === "--bgB") {
      flags.bgB = parseSrgb(argv[index + 1]);
      index += 1;
    } else if (arg === "--reference") {
      flags.reference = argv[index + 1];
      index += 1;
    } else if (arg === "--debug") {
      flags.debug = true;
    } else if (arg === "--threshold-low") {
      flags.thresholdLow = Number(argv[index + 1]);
      index += 1;
    } else if (arg === "--threshold-high") {
      flags.thresholdHigh = Number(argv[index + 1]);
      index += 1;
    } else if (arg === "--noise-removal") {
      flags.noiseRemoval = Number(argv[index + 1]);
      index += 1;
    } else if (arg === "--morphology-open") {
      flags.morphologyOpen = parseStructuringElement(argv[index + 1]);
      index += 1;
    } else if (arg === "--morphology-close") {
      flags.morphologyClose = parseStructuringElement(argv[index + 1]);
      index += 1;
    } else if (arg === "--validate-background") {
      flags.validateBackground = true;
    } else if (arg === "--background-border-width") {
      flags.backgroundBorderWidth = parsePositiveInteger(argv[index + 1]);
      index += 1;
    } else if (arg === "--background-threshold") {
      flags.backgroundThreshold = parsePositiveNumber(argv[index + 1]);
      index += 1;
    } else if (arg.startsWith("--")) {
      throw new Error(`Unknown flag: ${arg}`);
    } else {
      positional.push(arg);
    }
  }

  return { positional, flags };
}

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

function buildCleanupOptions(alpha, foreground, flags) {
  const options = { alpha, foreground };

  if (flags.thresholdLow !== undefined && flags.thresholdHigh !== undefined) {
    options.threshold = {
      alphaLow: flags.thresholdLow,
      alphaHigh: flags.thresholdHigh,
    };
  }

  if (flags.noiseRemoval !== undefined) {
    options.noiseRemoval = {
      maxArtifactSize: flags.noiseRemoval,
      connectivity: 4,
    };
  }

  if (flags.morphologyOpen || flags.morphologyClose) {
    options.morphology = {};
    if (flags.morphologyOpen) {
      options.morphology.opening = flags.morphologyOpen;
    }
    if (flags.morphologyClose) {
      options.morphology.closing = flags.morphologyClose;
    }
  }

  return options;
}

function shouldCleanup(flags) {
  return (
    flags.thresholdLow !== undefined ||
    flags.noiseRemoval !== undefined ||
    flags.morphologyOpen !== undefined ||
    flags.morphologyClose !== undefined
  );
}

async function writeAlphaMatte(alpha, path) {
  const pixelCount = alpha.width * alpha.height;
  const foregroundData = new Float32Array(pixelCount * 3);

  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    const value = alpha.data[pixel];
    foregroundData[pixel * 3] = value;
    foregroundData[pixel * 3 + 1] = value;
    foregroundData[pixel * 3 + 2] = value;
  }

  const foreground = {
    width: alpha.width,
    height: alpha.height,
    channels: 3,
    format: "linear-rgb",
    data: foregroundData,
  };
  const opaqueAlpha = {
    width: alpha.width,
    height: alpha.height,
    channels: 1,
    format: "alpha",
    data: new Float32Array(pixelCount).fill(1),
  };

  await exportPng({ foreground, alpha: opaqueAlpha, path });
}

async function writeOpaqueForeground(foreground, path) {
  const pixelCount = foreground.width * foreground.height;
  const opaqueAlpha = {
    width: foreground.width,
    height: foreground.height,
    channels: 1,
    format: "alpha",
    data: new Float32Array(pixelCount).fill(1),
  };

  await exportPng({ foreground, alpha: opaqueAlpha, path });
}

async function compareAlpha(outputPath, referencePath) {
  const outputImage = await loadImage(outputPath);
  const referenceImage = await loadImage(referencePath);

  if (outputImage.width !== referenceImage.width || outputImage.height !== referenceImage.height) {
    throw new Error(
      `Output and reference dimensions do not match: ` +
        `output ${outputImage.width}x${outputImage.height}, ` +
        `reference ${referenceImage.width}x${referenceImage.height}.`,
    );
  }

  const pixelCount = outputImage.width * outputImage.height;
  let totalError = 0;
  let maxError = 0;
  let above1 = 0;
  let above2 = 0;
  let above5 = 0;

  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    const outputAlpha = outputImage.data[pixel * 4 + 3];
    const referenceAlpha = referenceImage.data[pixel * 4 + 3];
    const error = Math.abs(outputAlpha - referenceAlpha) / 255;

    totalError += error;
    maxError = Math.max(maxError, error);

    if (error > 1 / 255) {
      above1 += 1;
    }
    if (error > 2 / 255) {
      above2 += 1;
    }
    if (error > 5 / 255) {
      above5 += 1;
    }
  }

  const mae = totalError / pixelCount;

  return {
    mae,
    maxError,
    threshold1Percentage: (above1 / pixelCount) * 100,
    threshold2Percentage: (above2 / pixelCount) * 100,
    threshold5Percentage: (above5 / pixelCount) * 100,
    pixelCount,
  };
}

async function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2));

  if (positional.length !== 3) {
    console.error(
      "Usage: node reconstruct-with-metrics.mjs <observationA> <observationB> <output> [options]",
    );
    console.error("");
    console.error("Options:");
    console.error(
      "  --bgA r,g,b                 Background color for observation A (default: 255,255,255)",
    );
    console.error(
      "  --bgB r,g,b                 Background color for observation B (default: 0,0,0)",
    );
    console.error("  --reference path.png        Reference image for alpha quality comparison");
    console.error("  --debug                     Write debug artifacts");
    console.error("  --threshold-low value       Alpha threshold low (requires --threshold-high)");
    console.error("  --threshold-high value      Alpha threshold high (requires --threshold-low)");
    console.error("  --noise-removal size        Connected-component noise removal size");
    console.error("  --morphology-open shape,r   Morphological opening (shape: square|disk|cross)");
    console.error("  --morphology-close shape,r  Morphological closing (shape: square|disk|cross)");
    console.error("  --validate-background       Enable background mismatch validation");
    console.error("  --background-border-width   Border width for background sampling");
    console.error("  --background-threshold      Linear RGB distance threshold for mismatch");
    process.exit(1);
  }

  const [observationAPath, observationBPath, outputPath] = positional;
  const bgA = flags.bgA ?? DEFAULT_WHITE;
  const bgB = flags.bgB ?? DEFAULT_BLACK;

  console.log("Loading observations...");
  const observationA = await loadImage(observationAPath);
  const observationB = await loadImage(observationBPath);

  console.log("Validating observations...");
  assertImagesValid(observationA, observationB);

  console.log("Converting declared backgrounds to linear RGB...");
  const backgroundA = srgbToLinearColor(bgA);
  const backgroundB = srgbToLinearColor(bgB);

  if (flags.validateBackground) {
    console.log("Validating background colors...");
    assertBackgroundColorsValid({
      imageA: observationA,
      imageB: observationB,
      backgroundA,
      backgroundB,
      borderWidth: flags.backgroundBorderWidth,
      threshold: flags.backgroundThreshold,
    });
  }

  console.log("Converting to linear RGB...");
  const linearA = srgbToLinear(observationA);
  const linearB = srgbToLinear(observationB);

  console.log("Reconstructing alpha...");
  const alpha = reconstructAlpha({
    input1: { observation: linearA, background: backgroundA },
    input2: { observation: linearB, background: backgroundB },
  });

  console.log("Reconstructing foreground...");
  let foreground = reconstructForeground({
    inputs: [
      { observation: linearA, background: backgroundA },
      { observation: linearB, background: backgroundB },
    ],
    alpha,
  });

  let finalAlpha = alpha;

  if (shouldCleanup(flags)) {
    console.log("Running cleanup...");
    const cleanupOptions = buildCleanupOptions(alpha, foreground, flags);
    const cleanupResult = cleanup(cleanupOptions);
    finalAlpha = cleanupResult.alpha;
    foreground = cleanupResult.foreground ?? foreground;
  }

  console.log("Exporting PNG...");
  await mkdir(dirname(outputPath), { recursive: true });
  const result = await exportPng({
    foreground,
    alpha: finalAlpha,
    path: outputPath,
  });

  console.log(`Wrote transparent PNG: ${result.path}`);
  console.log(`File size: ${result.bytes} bytes`);

  if (flags.debug) {
    const debugBase = outputPath.replace(/\.png$/iu, "");
    const alphaMattePath = `${debugBase}.debug-alpha-matte.png`;
    const foregroundPath = `${debugBase}.debug-foreground.png`;

    console.log("Writing debug artifacts...");
    await writeAlphaMatte(finalAlpha, alphaMattePath);
    await writeOpaqueForeground(foreground, foregroundPath);
    console.log(`Wrote alpha matte: ${alphaMattePath}`);
    console.log(`Wrote opaque foreground: ${foregroundPath}`);
  }

  if (flags.reference) {
    console.log("Comparing reconstructed alpha against reference...");
    const metrics = await compareAlpha(outputPath, flags.reference);
    console.log("");
    console.log("Alpha reconstruction metrics:");
    console.log(`  Pixel count:             ${metrics.pixelCount}`);
    console.log(`  Mean absolute error:     ${metrics.mae.toExponential(4)}`);
    console.log(`  Maximum error:           ${metrics.maxError.toExponential(4)}`);
    console.log(`  Pixels > 1/255 error:    ${metrics.threshold1Percentage.toFixed(2)}%`);
    console.log(`  Pixels > 2/255 error:    ${metrics.threshold2Percentage.toFixed(2)}%`);
    console.log(`  Pixels > 5/255 error:    ${metrics.threshold5Percentage.toFixed(2)}%`);
  }

  console.log("Validation run complete.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
