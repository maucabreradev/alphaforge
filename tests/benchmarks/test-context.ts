/**
 * Shared test helpers for benchmark metric tests.
 *
 * Builds plain alpha channel, foreground image, and metric context objects
 * that mirror the shapes defined in `benchmarks/metrics/types.mjs`. These
 * helpers do not import from `src/` or `dist/`: benchmark metrics are pure
 * functions that operate on plain data.
 */

export interface AlphaChannelData {
  width: number;
  height: number;
  channels: 1;
  format: "alpha";
  data: Float32Array;
}

export interface ForegroundImageData {
  width: number;
  height: number;
  channels: 3;
  format: "linear-rgb";
  data: Float32Array;
}

export interface BenchmarkMetricContext {
  actualAlpha: AlphaChannelData;
  actualForeground: ForegroundImageData;
  expectedAlpha?: AlphaChannelData | null;
  expectedForeground?: ForegroundImageData | null;
  backgroundA: readonly [number, number, number];
  backgroundB: readonly [number, number, number];
}

/**
 * Create a minimal alpha channel object for metric tests.
 */
export function createAlphaChannel(options: {
  width: number;
  height: number;
  data?: Float32Array;
}): AlphaChannelData {
  const { width, height } = options;
  const pixelCount = width * height;
  const data = options.data ?? new Float32Array(pixelCount);

  if (data.length !== pixelCount) {
    throw new Error("Alpha data length does not match dimensions");
  }

  return {
    width,
    height,
    channels: 1,
    format: "alpha",
    data,
  };
}

/**
 * Create a minimal foreground image object for metric tests.
 */
export function createForegroundImage(options: {
  width: number;
  height: number;
  data?: Float32Array;
}): ForegroundImageData {
  const { width, height } = options;
  const pixelCount = width * height;
  const data = options.data ?? new Float32Array(pixelCount * 3);

  if (data.length !== pixelCount * 3) {
    throw new Error("Foreground data length does not match dimensions");
  }

  return {
    width,
    height,
    channels: 3,
    format: "linear-rgb",
    data,
  };
}

/**
 * Create a benchmark metric context with valid defaults and optional
 * overrides.
 */
export function createContext(
  overrides: Partial<BenchmarkMetricContext> = {},
): BenchmarkMetricContext {
  return {
    actualAlpha: createAlphaChannel({ width: 4, height: 4 }),
    actualForeground: createForegroundImage({ width: 4, height: 4 }),
    backgroundA: [1, 1, 1],
    backgroundB: [0, 0, 0],
    ...overrides,
  };
}
