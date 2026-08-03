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

/**
 * Default number of histogram bins per color channel for the histogram-peak
 * background analysis strategy.
 */
export const DEFAULT_BACKGROUND_ANALYSIS_HISTOGRAM_BINS = 32;

/**
 * Default threshold for the optional alpha mask. Samples are included only when
 * their mask value is less than or equal to this value.
 */
export const DEFAULT_BACKGROUND_ANALYSIS_ALPHA_MASK_THRESHOLD = 0.1;

const SUPPORTED_STRATEGIES: readonly BackgroundAnalysisStrategy[] = [
  "border-mean",
  "border-median",
  "histogram-peak",
];

type Rgb = [number, number, number];

type AlphaMask = {
  readonly width: number;
  readonly height: number;
  readonly data: Float32Array;
};

type BorderSamples = {
  samples: Rgb[];
  edges: {
    top: Rgb[];
    bottom: Rgb[];
    left: Rgb[];
    right: Rgb[];
  };
};

type BorderStatistics = {
  background: Rgb;
  variance: Rgb;
  range: Rgb;
  sampleCount: number;
  edgeDistance: number;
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

function linearRgbDistance(a: Rgb, b: Rgb): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];

  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function effectiveBorderWidth(image: ImageData, requestedWidth: number): number {
  const maxAllowed = Math.min(
    Math.max(1, Math.floor(image.width / 2)),
    Math.max(1, Math.floor(image.height / 2)),
  );

  return clamp(requestedWidth, 1, maxAllowed);
}

function isMaskSampleIncluded(mask: AlphaMask, x: number, y: number, threshold: number): boolean {
  return mask.data[y * mask.width + x] <= threshold;
}

function collectWholeImageSamples(
  image: ImageData,
  mask: AlphaMask | undefined,
  maskThreshold: number,
): BorderSamples {
  const samples: Rgb[] = [];
  const edges = {
    top: [] as Rgb[],
    bottom: [] as Rgb[],
    left: [] as Rgb[],
    right: [] as Rgb[],
  };

  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      if (mask !== undefined && !isMaskSampleIncluded(mask, x, y, maskThreshold)) {
        continue;
      }

      const color = samplePixel(image, x, y);
      samples.push(color);

      // When the border consumes the entire image, every edge is the whole
      // image and the edge distance is zero.
      edges.top.push(color);
      edges.bottom.push(color);
      edges.left.push(color);
      edges.right.push(color);
    }
  }

  return { samples, edges };
}

function collectBorderEdgeSamples(
  image: ImageData,
  borderWidth: number,
  mask: AlphaMask | undefined,
  maskThreshold: number,
): BorderSamples {
  const samples: Rgb[] = [];
  const edges = {
    top: [] as Rgb[],
    bottom: [] as Rgb[],
    left: [] as Rgb[],
    right: [] as Rgb[],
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
      const topX = x;
      const topPixelY = topY + y;
      if (mask === undefined || isMaskSampleIncluded(mask, topX, topPixelY, maskThreshold)) {
        const topColor = samplePixel(image, topX, topPixelY);
        samples.push(topColor);
        edges.top.push(topColor);
      }

      const bottomPixelY = bottomY + y;
      if (mask === undefined || isMaskSampleIncluded(mask, x, bottomPixelY, maskThreshold)) {
        const bottomColor = samplePixel(image, x, bottomPixelY);
        samples.push(bottomColor);
        edges.bottom.push(bottomColor);
      }
    }
  }

  // Left and right edges, excluding corners.
  for (let y = borderWidth; y < height - borderWidth; y += 1) {
    for (let x = 0; x < borderWidth; x += 1) {
      const leftPixelX = leftX + x;
      if (mask === undefined || isMaskSampleIncluded(mask, leftPixelX, y, maskThreshold)) {
        const leftColor = samplePixel(image, leftPixelX, y);
        samples.push(leftColor);
        edges.left.push(leftColor);
      }

      const rightPixelX = rightX + x;
      if (mask === undefined || isMaskSampleIncluded(mask, rightPixelX, y, maskThreshold)) {
        const rightColor = samplePixel(image, rightPixelX, y);
        samples.push(rightColor);
        edges.right.push(rightColor);
      }
    }
  }

  return { samples, edges };
}

function collectBorderSamples(
  image: ImageData,
  borderWidth: number,
  mask: AlphaMask | undefined,
  maskThreshold: number,
): BorderSamples {
  const effective = effectiveBorderWidth(image, borderWidth);

  if (effective * 2 >= Math.min(image.width, image.height)) {
    return collectWholeImageSamples(image, mask, maskThreshold);
  }

  return collectBorderEdgeSamples(image, effective, mask, maskThreshold);
}

function computeMean(samples: Rgb[]): Rgb | undefined {
  const count = samples.length;
  if (count === 0) {
    return undefined;
  }

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;

  for (const sample of samples) {
    sumR += sample[0];
    sumG += sample[1];
    sumB += sample[2];
  }

  return [sumR / count, sumG / count, sumB / count];
}

function computeMedian(samples: Rgb[]): Rgb | undefined {
  const count = samples.length;
  if (count === 0) {
    return undefined;
  }

  const red = new Float64Array(count);
  const green = new Float64Array(count);
  const blue = new Float64Array(count);

  for (let i = 0; i < count; i += 1) {
    const sample = samples[i];
    red[i] = sample[0];
    green[i] = sample[1];
    blue[i] = sample[2];
  }

  red.sort();
  green.sort();
  blue.sort();

  const median = (sorted: Float64Array): number => {
    const n = sorted.length;
    if (n % 2 === 1) {
      return sorted[(n - 1) / 2];
    }
    return (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  };

  return [median(red), median(green), median(blue)];
}

function computePopulationVariance(samples: Rgb[], mean: Rgb): Rgb {
  const count = samples.length;
  if (count === 0) {
    return [0, 0, 0];
  }

  let sumSqR = 0;
  let sumSqG = 0;
  let sumSqB = 0;

  for (const sample of samples) {
    const dr = sample[0] - mean[0];
    const dg = sample[1] - mean[1];
    const db = sample[2] - mean[2];
    sumSqR += dr * dr;
    sumSqG += dg * dg;
    sumSqB += db * db;
  }

  return [Math.max(0, sumSqR / count), Math.max(0, sumSqG / count), Math.max(0, sumSqB / count)];
}

function computeRange(samples: Rgb[]): Rgb {
  if (samples.length === 0) {
    return [0, 0, 0];
  }

  let minR = samples[0][0];
  let minG = samples[0][1];
  let minB = samples[0][2];
  let maxR = samples[0][0];
  let maxG = samples[0][1];
  let maxB = samples[0][2];

  for (let i = 1; i < samples.length; i += 1) {
    const sample = samples[i];
    minR = Math.min(minR, sample[0]);
    minG = Math.min(minG, sample[1]);
    minB = Math.min(minB, sample[2]);
    maxR = Math.max(maxR, sample[0]);
    maxG = Math.max(maxG, sample[1]);
    maxB = Math.max(maxB, sample[2]);
  }

  return [maxR - minR, maxG - minG, maxB - minB];
}

function computeMaxEdgeDistance(edgeCenters: readonly (Rgb | undefined)[]): number {
  const definedCenters = edgeCenters.filter((center): center is Rgb => center !== undefined);

  if (definedCenters.length < 2) {
    return 0;
  }

  let maxDistance = 0;

  for (let i = 0; i < definedCenters.length; i += 1) {
    for (let j = i + 1; j < definedCenters.length; j += 1) {
      maxDistance = Math.max(maxDistance, linearRgbDistance(definedCenters[i], definedCenters[j]));
    }
  }

  return maxDistance;
}

function estimateByMean(samples: BorderSamples): BorderStatistics {
  const background = computeMean(samples.samples) ?? [0, 0, 0];
  const variance = computePopulationVariance(samples.samples, background);
  const range = computeRange(samples.samples);

  const edgeMeans = [
    computeMean(samples.edges.top),
    computeMean(samples.edges.bottom),
    computeMean(samples.edges.left),
    computeMean(samples.edges.right),
  ];

  return {
    background,
    variance,
    range,
    sampleCount: samples.samples.length,
    edgeDistance: computeMaxEdgeDistance(edgeMeans),
  };
}

function estimateByMedian(samples: BorderSamples): BorderStatistics {
  const background = computeMedian(samples.samples) ?? [0, 0, 0];
  const variance = computePopulationVariance(samples.samples, background);
  const range = computeRange(samples.samples);

  const edgeMedians = [
    computeMedian(samples.edges.top),
    computeMedian(samples.edges.bottom),
    computeMedian(samples.edges.left),
    computeMedian(samples.edges.right),
  ];

  return {
    background,
    variance,
    range,
    sampleCount: samples.samples.length,
    edgeDistance: computeMaxEdgeDistance(edgeMedians),
  };
}

function estimateByHistogramPeak(samples: BorderSamples, binsPerChannel: number): BorderStatistics {
  const sampleCount = samples.samples.length;
  const binCount = binsPerChannel * binsPerChannel * binsPerChannel;
  const histogram = new Uint32Array(binCount);
  const binSumsR = new Float64Array(binCount);
  const binSumsG = new Float64Array(binCount);
  const binSumsB = new Float64Array(binCount);

  for (const sample of samples.samples) {
    const rBin = Math.min(binsPerChannel - 1, Math.floor(sample[0] * binsPerChannel));
    const gBin = Math.min(binsPerChannel - 1, Math.floor(sample[1] * binsPerChannel));
    const bBin = Math.min(binsPerChannel - 1, Math.floor(sample[2] * binsPerChannel));
    const index = (rBin * binsPerChannel + gBin) * binsPerChannel + bBin;

    histogram[index] += 1;
    binSumsR[index] += sample[0];
    binSumsG[index] += sample[1];
    binSumsB[index] += sample[2];
  }

  let peakIndex = 0;
  let peakCount = histogram[0];
  for (let i = 1; i < binCount; i += 1) {
    if (histogram[i] > peakCount) {
      peakCount = histogram[i];
      peakIndex = i;
    }
  }

  const background: Rgb =
    peakCount === 0
      ? [0, 0, 0]
      : [
          binSumsR[peakIndex] / peakCount,
          binSumsG[peakIndex] / peakCount,
          binSumsB[peakIndex] / peakCount,
        ];

  const variance = computePopulationVariance(samples.samples, background);
  const range = computeRange(samples.samples);

  const edgeMeans = [
    computeMean(samples.edges.top),
    computeMean(samples.edges.bottom),
    computeMean(samples.edges.left),
    computeMean(samples.edges.right),
  ];

  return {
    background,
    variance,
    range,
    sampleCount,
    edgeDistance: computeMaxEdgeDistance(edgeMeans),
  };
}

function analyzeBorder(
  image: ImageData,
  borderWidth: number,
  strategy: BackgroundAnalysisStrategy,
  histogramBins: number,
  mask: AlphaMask | undefined,
  maskThreshold: number,
): BorderStatistics {
  const samples = collectBorderSamples(image, borderWidth, mask, maskThreshold);

  switch (strategy) {
    case "border-mean":
      return estimateByMean(samples);
    case "border-median":
      return estimateByMedian(samples);
    case "histogram-peak":
      return estimateByHistogramPeak(samples, histogramBins);
  }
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

function assertValidStrategy(strategy: BackgroundAnalysisStrategy): void {
  if (!SUPPORTED_STRATEGIES.includes(strategy)) {
    throw new Error(
      `Unsupported background analysis strategy "${strategy}". Supported strategies are ${SUPPORTED_STRATEGIES.join(", ")}.`,
    );
  }
}

function assertValidHistogramBins(bins: number): void {
  if (!Number.isInteger(bins) || bins < 2) {
    throw new Error(`histogramBins must be an integer >= 2, got ${bins}.`);
  }
}

function assertValidAlphaMask(mask: AlphaMask, image: ImageData): void {
  if (!Number.isInteger(mask.width) || mask.width !== image.width) {
    throw new Error(`alphaMask width (${mask.width}) must match image width (${image.width}).`);
  }

  if (!Number.isInteger(mask.height) || mask.height !== image.height) {
    throw new Error(`alphaMask height (${mask.height}) must match image height (${image.height}).`);
  }

  const expectedLength = mask.width * mask.height;
  if (mask.data.length !== expectedLength) {
    throw new Error(
      `alphaMask data length ${mask.data.length} does not match expected ${expectedLength}.`,
    );
  }

  for (let i = 0; i < expectedLength; i += 1) {
    const value = mask.data[i];
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new Error(`alphaMask value at index ${i} is outside the valid range [0, 1].`);
    }
  }
}

function assertValidAlphaMaskThreshold(threshold: number): void {
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    throw new Error(`alphaMaskThreshold must be in [0, 1], got ${threshold}.`);
  }
}

/**
 * Analyze an image border to estimate the background color and its reliability.
 *
 * The function operates deterministically on a single ImageData input. It does
 * not load files, decode images, or modify the input. The image path is ignored.
 *
 * @param image - The RGBA8 image to analyze.
 * @param options - Optional border width, analysis strategy, histogram bins, and alpha mask.
 * @returns A structured background analysis result.
 */
export function analyzeBackground(
  image: ImageData,
  options: BackgroundAnalysisOptions = {},
): BackgroundAnalysisResult {
  assertValidImageData(image);

  const strategy = options.strategy ?? "border-mean";
  assertValidStrategy(strategy);

  const borderWidth = options.borderWidth ?? DEFAULT_BACKGROUND_ANALYSIS_BORDER_WIDTH;
  const histogramBins = options.histogramBins ?? DEFAULT_BACKGROUND_ANALYSIS_HISTOGRAM_BINS;
  assertValidHistogramBins(histogramBins);

  const alphaMask = options.alphaMask;
  if (alphaMask !== undefined) {
    assertValidAlphaMask(alphaMask, image);
  }

  const alphaMaskThreshold =
    options.alphaMaskThreshold ?? DEFAULT_BACKGROUND_ANALYSIS_ALPHA_MASK_THRESHOLD;
  assertValidAlphaMaskThreshold(alphaMaskThreshold);

  const { background, variance, range, sampleCount, edgeDistance } = analyzeBorder(
    image,
    borderWidth,
    strategy,
    histogramBins,
    alphaMask,
    alphaMaskThreshold,
  );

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

  if (alphaMask !== undefined && sampleCount === 0) {
    concerns.push(
      "The alpha mask excluded all border samples; no background color could be estimated.",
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
