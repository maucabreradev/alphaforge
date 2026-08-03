import type { ImageData } from "../io/image-types.js";
import { srgbToLinearChannel } from "../color/srgb.js";
import type {
  BackgroundAnalysisOptions,
  BackgroundAnalysisResult,
  BackgroundAnalysisStrategy,
} from "./refinement-types.js";

/**
 * Default border width in pixels for background analysis.
 *
 * Refinement owns this default independently of the Validation layer to keep
 * the modules decoupled.
 */
export const DEFAULT_BACKGROUND_ANALYSIS_BORDER_WIDTH = 4;

/**
 * Calibrated tolerance for the average per-channel population variance in
 * linear RGB space.
 *
 * Uniform backgrounds should stay well below this value; textured, noisy, or
 * gradient backgrounds will exceed it and reduce the variance score.
 */
export const DEFAULT_BACKGROUND_ANALYSIS_VARIANCE_TOLERANCE = 0.0002;

/**
 * Calibrated tolerance for the maximum linear RGB distance between any two
 * border edge means.
 *
 * Uniform backgrounds produce a distance near zero. Different edges (e.g., a
 * foreground object touching one side) push the distance above this tolerance.
 */
export const DEFAULT_BACKGROUND_ANALYSIS_EDGE_TOLERANCE = 0.05;

/**
 * Minimum number of sampled border pixels considered sufficient for a reliable
 * background estimate.
 */
export const DEFAULT_BACKGROUND_ANALYSIS_REQUIRED_SAMPLE_COUNT = 100;

/**
 * Confidence threshold above which a background estimate is considered
 * reliable.
 */
export const DEFAULT_BACKGROUND_ANALYSIS_RELIABILITY_THRESHOLD = 0.85;

const SUPPORTED_STRATEGY: BackgroundAnalysisStrategy = "border-mean";

type Rgb = [number, number, number];

type Accumulator = {
  sums: Rgb;
  squaredSums: Rgb;
  mins: Rgb;
  maxs: Rgb;
  count: number;
};

type EdgeAccumulator = {
  sums: Rgb;
  count: number;
};

type EdgeStats = {
  top: EdgeAccumulator;
  bottom: EdgeAccumulator;
  left: EdgeAccumulator;
  right: EdgeAccumulator;
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

function toLinearNormalized(channel: number): number {
  return srgbToLinearChannel(clamp(channel, 0, 255) / 255);
}

function samplePixel(image: ImageData, x: number, y: number): Rgb {
  const index = (y * image.width + x) * image.channels;
  const data = image.data;

  return [
    toLinearNormalized(data[index]),
    toLinearNormalized(data[index + 1]),
    toLinearNormalized(data[index + 2]),
  ];
}

function createAccumulator(): Accumulator {
  return {
    sums: [0, 0, 0],
    squaredSums: [0, 0, 0],
    mins: [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY],
    maxs: [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY],
    count: 0,
  };
}

function createEdgeAccumulator(): EdgeAccumulator {
  return {
    sums: [0, 0, 0],
    count: 0,
  };
}

function addSample(accumulator: Accumulator, color: Rgb): void {
  accumulator.sums[0] += color[0];
  accumulator.sums[1] += color[1];
  accumulator.sums[2] += color[2];

  accumulator.squaredSums[0] += color[0] * color[0];
  accumulator.squaredSums[1] += color[1] * color[1];
  accumulator.squaredSums[2] += color[2] * color[2];

  accumulator.mins[0] = Math.min(accumulator.mins[0], color[0]);
  accumulator.mins[1] = Math.min(accumulator.mins[1], color[1]);
  accumulator.mins[2] = Math.min(accumulator.mins[2], color[2]);

  accumulator.maxs[0] = Math.max(accumulator.maxs[0], color[0]);
  accumulator.maxs[1] = Math.max(accumulator.maxs[1], color[1]);
  accumulator.maxs[2] = Math.max(accumulator.maxs[2], color[2]);

  accumulator.count += 1;
}

function addEdgeSample(edge: EdgeAccumulator, color: Rgb): void {
  edge.sums[0] += color[0];
  edge.sums[1] += color[1];
  edge.sums[2] += color[2];
  edge.count += 1;
}

function finalizeMean(accumulator: Accumulator, count: number): Rgb {
  if (count === 0) {
    return [0, 0, 0];
  }

  return [accumulator.sums[0] / count, accumulator.sums[1] / count, accumulator.sums[2] / count];
}

function finalizeVariance(accumulator: Accumulator, mean: Rgb, count: number): Rgb {
  if (count === 0) {
    return [0, 0, 0];
  }

  return [
    Math.max(0, accumulator.squaredSums[0] / count - mean[0] * mean[0]),
    Math.max(0, accumulator.squaredSums[1] / count - mean[1] * mean[1]),
    Math.max(0, accumulator.squaredSums[2] / count - mean[2] * mean[2]),
  ];
}

function finalizeRange(accumulator: Accumulator, count: number): Rgb {
  if (count === 0) {
    return [0, 0, 0];
  }

  return [
    accumulator.maxs[0] - accumulator.mins[0],
    accumulator.maxs[1] - accumulator.mins[1],
    accumulator.maxs[2] - accumulator.mins[2],
  ];
}

function finalizeEdgeMean(edge: EdgeAccumulator, fallback: Rgb): Rgb {
  if (edge.count === 0) {
    return fallback;
  }

  return [edge.sums[0] / edge.count, edge.sums[1] / edge.count, edge.sums[2] / edge.count];
}

function linearRgbDistance(a: Rgb, b: Rgb): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];

  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function maxEdgeDistance(edgeStats: EdgeStats, mean: Rgb): number {
  const means: Rgb[] = [
    finalizeEdgeMean(edgeStats.top, mean),
    finalizeEdgeMean(edgeStats.bottom, mean),
    finalizeEdgeMean(edgeStats.left, mean),
    finalizeEdgeMean(edgeStats.right, mean),
  ];

  let maxDistance = 0;

  for (let i = 0; i < means.length; i += 1) {
    for (let j = i + 1; j < means.length; j += 1) {
      maxDistance = Math.max(maxDistance, linearRgbDistance(means[i], means[j]));
    }
  }

  return maxDistance;
}

function effectiveBorderWidth(image: ImageData, requestedWidth: number): number {
  const maxAllowed = Math.min(
    Math.max(1, Math.floor(image.width / 2)),
    Math.max(1, Math.floor(image.height / 2)),
  );

  return clamp(requestedWidth, 1, maxAllowed);
}

function sampleWholeImage(image: ImageData): { accumulator: Accumulator; edgeStats: EdgeStats } {
  const accumulator = createAccumulator();
  const edgeStats: EdgeStats = {
    top: createEdgeAccumulator(),
    bottom: createEdgeAccumulator(),
    left: createEdgeAccumulator(),
    right: createEdgeAccumulator(),
  };

  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      const color = samplePixel(image, x, y);
      addSample(accumulator, color);

      // When the border consumes the entire image, every edge is the whole
      // image and the edge distance is zero.
      addEdgeSample(edgeStats.top, color);
      addEdgeSample(edgeStats.bottom, color);
      addEdgeSample(edgeStats.left, color);
      addEdgeSample(edgeStats.right, color);
    }
  }

  return { accumulator, edgeStats };
}

function sampleBorderEdges(
  image: ImageData,
  borderWidth: number,
): { accumulator: Accumulator; edgeStats: EdgeStats } {
  const accumulator = createAccumulator();
  const edgeStats: EdgeStats = {
    top: createEdgeAccumulator(),
    bottom: createEdgeAccumulator(),
    left: createEdgeAccumulator(),
    right: createEdgeAccumulator(),
  };

  const width = image.width;
  const height = image.height;
  const topY = 0;
  const bottomY = height - borderWidth;
  const leftX = 0;
  const rightX = width - borderWidth;

  // Top and bottom edges, including corners.
  for (let y = 0; y < borderWidth; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const topColor = samplePixel(image, x, topY + y);
      addSample(accumulator, topColor);
      addEdgeSample(edgeStats.top, topColor);

      const bottomColor = samplePixel(image, x, bottomY + y);
      addSample(accumulator, bottomColor);
      addEdgeSample(edgeStats.bottom, bottomColor);
    }
  }

  // Left and right edges, excluding corners.
  for (let y = borderWidth; y < height - borderWidth; y += 1) {
    for (let x = 0; x < borderWidth; x += 1) {
      const leftColor = samplePixel(image, leftX + x, y);
      addSample(accumulator, leftColor);
      addEdgeSample(edgeStats.left, leftColor);

      const rightColor = samplePixel(image, rightX + x, y);
      addSample(accumulator, rightColor);
      addEdgeSample(edgeStats.right, rightColor);
    }
  }

  return { accumulator, edgeStats };
}

function analyzeBorder(
  image: ImageData,
  borderWidth: number,
): {
  mean: Rgb;
  variance: Rgb;
  range: Rgb;
  sampleCount: number;
  edgeDistance: number;
} {
  const width = effectiveBorderWidth(image, borderWidth);

  let result: { accumulator: Accumulator; edgeStats: EdgeStats };

  if (width * 2 >= Math.min(image.width, image.height)) {
    result = sampleWholeImage(image);
  } else {
    result = sampleBorderEdges(image, width);
  }

  const { accumulator, edgeStats } = result;
  const count = accumulator.count;
  const mean = finalizeMean(accumulator, count);
  const variance = finalizeVariance(accumulator, mean, count);
  const range = finalizeRange(accumulator, count);
  const edgeDistance = maxEdgeDistance(edgeStats, mean);

  return {
    mean,
    variance,
    range,
    sampleCount: count,
    edgeDistance,
  };
}

function assertValidImageData(image: ImageData): void {
  if (image.format !== "rgba8") {
    throw new Error(`Background analysis requires format "rgba8", received "${image.format}".`);
  }

  if (image.channels !== 4) {
    throw new Error(`Background analysis requires 4 channels, received ${image.channels}.`);
  }

  if (image.width <= 0 || image.height <= 0) {
    throw new Error(
      `Background analysis requires positive dimensions, received ${image.width}x${image.height}.`,
    );
  }

  const expectedSize = image.width * image.height * image.channels;

  if (image.data.length !== expectedSize) {
    throw new Error(
      `Background analysis data length mismatch: expected ${expectedSize}, received ${image.data.length}.`,
    );
  }
}

/**
 * Analyze an image border to estimate the background color and its reliability.
 *
 * The function operates deterministically on a single ImageData input. It does
 * not load files, decode images, or modify the input. The image path is ignored.
 *
 * @param image - The RGBA8 image to analyze.
 * @param options - Optional border width and analysis strategy.
 * @returns A structured background analysis result.
 */
export function analyzeBackground(
  image: ImageData,
  options: BackgroundAnalysisOptions = {},
): BackgroundAnalysisResult {
  assertValidImageData(image);

  const strategy = options.strategy ?? SUPPORTED_STRATEGY;

  if (strategy !== SUPPORTED_STRATEGY) {
    throw new Error(
      `Unsupported background analysis strategy "${strategy}". Phase 8.7.2 supports "${SUPPORTED_STRATEGY}" only.`,
    );
  }

  const borderWidth = options.borderWidth ?? DEFAULT_BACKGROUND_ANALYSIS_BORDER_WIDTH;
  const {
    mean: background,
    variance,
    range,
    sampleCount,
    edgeDistance,
  } = analyzeBorder(image, borderWidth);

  const averageVariance = (variance[0] + variance[1] + variance[2]) / 3;

  const varianceScore = clamp(
    1 - averageVariance / DEFAULT_BACKGROUND_ANALYSIS_VARIANCE_TOLERANCE,
    0,
    1,
  );
  const edgeScore = clamp(1 - edgeDistance / DEFAULT_BACKGROUND_ANALYSIS_EDGE_TOLERANCE, 0, 1);
  const sampleScore = clamp(sampleCount / DEFAULT_BACKGROUND_ANALYSIS_REQUIRED_SAMPLE_COUNT, 0, 1);

  const confidence = varianceScore * edgeScore * sampleScore;
  const isReliable = confidence >= DEFAULT_BACKGROUND_ANALYSIS_RELIABILITY_THRESHOLD;

  const concerns: string[] = [];

  if (sampleScore < 1) {
    concerns.push(
      `The sampled border region is too small for a reliable background estimate (sampleCount=${sampleCount}, required=${DEFAULT_BACKGROUND_ANALYSIS_REQUIRED_SAMPLE_COUNT}).`,
    );
  }

  if (varianceScore < 1) {
    concerns.push(
      "High variance detected in the sampled border region; the background may be textured, noisy, or non-uniform.",
    );
  }

  if (edgeScore < 1) {
    concerns.push(
      "Inconsistent border edges detected; the background may not be uniform or a foreground object may touch the border.",
    );
  }

  if (!isReliable) {
    concerns.push("The background estimate is not reliable enough to use for reconstruction.");
  }

  return {
    background,
    strategy,
    variance,
    range,
    confidence,
    sampleCount,
    isReliable,
    concerns,
  };
}
