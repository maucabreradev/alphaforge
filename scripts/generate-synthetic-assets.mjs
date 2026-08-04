import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { linearToSrgb, loadImage, srgbToLinear } from "../dist/index.js";

/**
 * Synthetic test asset generator for AlphaForge.
 *
 * Creates a controlled RGBA reference image and two observations of the same
 * foreground over white and black backgrounds. The foreground is composited in
 * linear RGB so the AlphaForge reconstruction has a mathematically correct
 * ground truth to compare against.
 *
 * Outputs:
 *   - original-reference.png
 *   - observation-white.png
 *   - observation-black.png
 *
 * Usage:
 *   pnpm build
 *   node scripts/generate-synthetic-assets.mjs [output-directory]
 *
 * Default output directory: validation/outputs/synthetic/
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_OUTPUT_DIR = join(__dirname, "..", "validation", "outputs", "synthetic");
const OUTPUT_DIR = process.argv[2] ? process.argv[2] : DEFAULT_OUTPUT_DIR;

const WIDTH = 512;
const HEIGHT = 512;

const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];

const COLORS = {
  largeCircle: [220, 40, 60],
  smallCircle: [40, 80, 220],
  rectangle: [60, 180, 60],
  gradientRect: [180, 60, 180],
  default: [0, 0, 0],
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function smoothstep(edge0, edge1, value) {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function largeCircleAlpha(x, y) {
  const cx = 180;
  const cy = 220;
  const innerRadius = 140;
  const outerRadius = 170;
  const distance = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
  return 1 - smoothstep(innerRadius, outerRadius, distance);
}

function smallCircleAlpha(x, y) {
  const cx = 350;
  const cy = 350;
  const innerRadius = 20;
  const outerRadius = 25;
  const distance = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
  return 1 - smoothstep(innerRadius, outerRadius, distance);
}

function rectangleAlpha(x, y) {
  if (x >= 80 && x < 200 && y >= 360 && y < 420) {
    return 1;
  }
  return 0;
}

function gradientRectAlpha(x, y) {
  if (x < 260 || x >= 400 || y < 100 || y >= 200) {
    return 0;
  }
  return (x - 260) / (400 - 260);
}

function computeAlpha(x, y) {
  return Math.max(
    largeCircleAlpha(x, y),
    smallCircleAlpha(x, y),
    rectangleAlpha(x, y),
    gradientRectAlpha(x, y),
  );
}

function computeForegroundColor(x, y) {
  if (smallCircleAlpha(x, y) > 0) {
    return COLORS.smallCircle;
  }
  if (gradientRectAlpha(x, y) > 0) {
    return COLORS.gradientRect;
  }
  if (rectangleAlpha(x, y) > 0) {
    return COLORS.rectangle;
  }
  if (largeCircleAlpha(x, y) > 0) {
    return COLORS.largeCircle;
  }
  return COLORS.default;
}

function createReferenceImage() {
  const data = new Uint8Array(WIDTH * HEIGHT * 4);

  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const alpha = computeAlpha(x, y);
      const [r, g, b] = computeForegroundColor(x, y);
      const index = (y * WIDTH + x) * 4;
      data[index] = r;
      data[index + 1] = g;
      data[index + 2] = b;
      data[index + 3] = Math.round(alpha * 255);
    }
  }

  return data;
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

function createObservation(backgroundSrgb, referenceLinear) {
  const backgroundLinear = srgbToLinearColor(backgroundSrgb);
  const linearData = new Float32Array(WIDTH * HEIGHT * 4);

  for (let i = 0; i < WIDTH * HEIGHT; i += 1) {
    const alpha = referenceLinear.data[i * 4 + 3];
    const foregroundRed = referenceLinear.data[i * 4];
    const foregroundGreen = referenceLinear.data[i * 4 + 1];
    const foregroundBlue = referenceLinear.data[i * 4 + 2];

    linearData[i * 4] = alpha * foregroundRed + (1 - alpha) * backgroundLinear[0];
    linearData[i * 4 + 1] = alpha * foregroundGreen + (1 - alpha) * backgroundLinear[1];
    linearData[i * 4 + 2] = alpha * foregroundBlue + (1 - alpha) * backgroundLinear[2];
    linearData[i * 4 + 3] = 1;
  }

  return {
    width: WIDTH,
    height: HEIGHT,
    channels: 4,
    format: "linear-rgba8",
    data: linearData,
    path: "",
  };
}

async function writePng(imageData, filename) {
  const path = join(OUTPUT_DIR, filename);
  await sharp(imageData.data, {
    raw: {
      width: imageData.width,
      height: imageData.height,
      channels: imageData.channels,
    },
  })
    .png()
    .toFile(path);
  return path;
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });

  console.log(`Generating ${WIDTH}x${HEIGHT} synthetic test assets in ${OUTPUT_DIR}...`);

  const referencePath = await writePng(
    {
      width: WIDTH,
      height: HEIGHT,
      channels: 4,
      data: createReferenceImage(),
    },
    "original-reference.png",
  );
  console.log(`Wrote reference: ${referencePath}`);

  const referenceImage = await loadImage(referencePath);
  const referenceLinear = srgbToLinear(referenceImage);

  const whiteObservation = createObservation(WHITE, referenceLinear);
  const whiteObservationPath = await writePng(
    linearToSrgb(whiteObservation),
    "observation-white.png",
  );
  console.log(`Wrote observation: ${whiteObservationPath}`);

  const blackObservation = createObservation(BLACK, referenceLinear);
  const blackObservationPath = await writePng(
    linearToSrgb(blackObservation),
    "observation-black.png",
  );
  console.log(`Wrote observation: ${blackObservationPath}`);

  console.log("Synthetic test assets generated successfully.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
