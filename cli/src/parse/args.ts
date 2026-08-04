/**
 * CLI argument parsing and flag validation.
 *
 * Parsing uses Node's built-in `node:util` `parseArgs` in strict mode so
 * unknown flags and malformed values fail explicitly. Subcommand dispatch and
 * value validation live here; no library code is imported.
 */

import { parseArgs } from "node:util";
import { CliUsageError } from "../errors.js";
import {
  parseConnectivity,
  parseIntegerInRange,
  parseNumberInRange,
  parseOddPositiveInteger,
  parsePositiveInteger,
  parseSrgbColor,
  parseStructuringElement,
  type SrgbColor,
  type StructuringElement,
} from "./validate.js";

export type BackgroundStrategy = "border-mean" | "border-median" | "histogram-peak";

export interface ReconstructThresholdOptions {
  readonly alphaLow: number;
  readonly alphaHigh: number;
}

export interface ReconstructMorphologyOptions {
  readonly opening?: StructuringElement;
  readonly closing?: StructuringElement;
}

export interface ReconstructDecontaminationOptions {
  readonly background: SrgbColor;
  readonly strength?: number;
  readonly distanceThreshold?: number;
}

export interface ValidatedReconstructOptions {
  readonly inputA: string;
  readonly inputB: string;
  readonly output: string;
  readonly backgroundMode: "auto" | "declared";
  readonly backgroundA?: SrgbColor;
  readonly backgroundB?: SrgbColor;
  readonly strategy: BackgroundStrategy;
  readonly validateBackground: boolean;
  readonly backgroundBorderWidth?: number;
  readonly backgroundThreshold?: number;
  readonly threshold?: ReconstructThresholdOptions;
  readonly noiseRemoval?: number;
  readonly noiseConnectivity: 4 | 8;
  readonly medianFilter?: number;
  readonly morphology?: ReconstructMorphologyOptions;
  readonly decontamination?: ReconstructDecontaminationOptions;
  readonly trim: boolean;
  readonly trimThreshold: number;
  readonly failOnUnreliableBackground: boolean;
  readonly verbose: boolean;
  readonly quiet: boolean;
}

export interface ValidatedAnalyzeOptions {
  readonly input: string;
  readonly strategy: BackgroundStrategy;
  readonly borderWidth?: number;
  readonly histogramBins?: number;
  readonly verbose: boolean;
  readonly quiet: boolean;
}

export type ParsedCommand =
  | { readonly command: "help"; readonly topic?: "reconstruct" | "analyze" }
  | { readonly command: "version" }
  | { readonly command: "reconstruct"; readonly values: ValidatedReconstructOptions }
  | { readonly command: "analyze"; readonly values: ValidatedAnalyzeOptions };

const RECONSTRUCT_OPTIONS: Record<
  string,
  { type: "string" | "boolean"; default?: string | boolean }
> = {
  "input-a": { type: "string" },
  "input-b": { type: "string" },
  output: { type: "string" },
  background: { type: "string" },
  "background-a": { type: "string" },
  "background-b": { type: "string" },
  "background-strategy": { type: "string", default: "border-mean" },
  "validate-background": { type: "boolean", default: false },
  "background-border-width": { type: "string" },
  "background-threshold": { type: "string" },
  "threshold-low": { type: "string" },
  "threshold-high": { type: "string" },
  "noise-removal": { type: "string" },
  "noise-connectivity": { type: "string" },
  "median-filter": { type: "string" },
  "morphology-open": { type: "string" },
  "morphology-closing": { type: "string" },
  "decontaminate-background": { type: "string" },
  "decontaminate-strength": { type: "string" },
  "decontaminate-distance": { type: "string" },
  trim: { type: "boolean", default: false },
  "trim-threshold": { type: "string" },
  "fail-on-unreliable-background": { type: "boolean", default: false },
  verbose: { type: "boolean", default: false },
  quiet: { type: "boolean", default: false },
};

const ANALYZE_OPTIONS: Record<string, { type: "string" | "boolean"; default?: string | boolean }> =
  {
    input: { type: "string" },
    strategy: { type: "string", default: "border-mean" },
    "border-width": { type: "string" },
    "histogram-bins": { type: "string" },
    verbose: { type: "boolean", default: false },
    quiet: { type: "boolean", default: false },
  };

/**
 * Parse the full command line into a dispatched command.
 */
export function parseCli(argv: readonly string[]): ParsedCommand {
  if (argv.length === 0) {
    return { command: "help" };
  }

  const [first, ...rest] = argv;

  if (first === "--help" || first === "-h") {
    return { command: "help" };
  }
  if (first === "--version" || first === "-v") {
    return { command: "version" };
  }

  if (rest.includes("--help") || rest.includes("-h")) {
    if (first === "reconstruct") {
      return { command: "help", topic: "reconstruct" };
    }
    if (first === "analyze") {
      return { command: "help", topic: "analyze" };
    }
    return { command: "help" };
  }

  if (first === "version") {
    return { command: "version" };
  }

  if (first === "help") {
    const topic = rest.find((arg) => !arg.startsWith("-"));
    if (topic === "reconstruct" || topic === "analyze") {
      return { command: "help", topic };
    }
    return { command: "help" };
  }

  switch (first) {
    case "reconstruct":
      return {
        command: "reconstruct",
        values: validateReconstructOptions(parseRawArgs(rest, RECONSTRUCT_OPTIONS)),
      };
    case "analyze":
      return {
        command: "analyze",
        values: validateAnalyzeOptions(parseRawArgs(rest, ANALYZE_OPTIONS)),
      };
    default:
      throw new CliUsageError(`Unknown command "${first}".`);
  }
}

function parseRawArgs(
  args: readonly string[],
  options: Record<string, { type: "string" | "boolean"; default?: string | boolean }>,
): Record<string, string | boolean | undefined> {
  try {
    const parsed = parseArgs({ args: [...args], options, strict: true, allowPositionals: false });
    return parsed.values as Record<string, string | boolean | undefined>;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new CliUsageError(`Invalid arguments: ${message}`);
  }
}

function parseBackgroundStrategy(value: string): BackgroundStrategy {
  if (value !== "border-mean" && value !== "border-median" && value !== "histogram-peak") {
    throw new CliUsageError(
      `Flag --background-strategy expects "border-mean", "border-median", or "histogram-peak", got "${value}".`,
    );
  }
  return value;
}

function requireString(values: Record<string, string | boolean | undefined>, flag: string): string {
  const value = values[flag];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new CliUsageError(`Missing required flag ${flag}.`);
  }
  return value;
}

function validateReconstructOptions(
  values: Record<string, string | boolean | undefined>,
): ValidatedReconstructOptions {
  const inputA = requireString(values, "input-a");
  const inputB = requireString(values, "input-b");
  const output = requireString(values, "output");

  const background = typeof values.background === "string" ? values.background : "auto";
  const backgroundExplicit = typeof values.background === "string";
  if (background !== "auto") {
    throw new CliUsageError(
      `Flag --background expects "auto", got "${background}". Use --background-a and --background-b for explicit colors.`,
    );
  }

  const backgroundA = values["background-a"];
  const backgroundB = values["background-b"];
  const hasA = typeof backgroundA === "string" && backgroundA.trim().length > 0;
  const hasB = typeof backgroundB === "string" && backgroundB.trim().length > 0;

  if (backgroundExplicit && (hasA || hasB)) {
    throw new CliUsageError(
      "Flag --background cannot be combined with --background-a or --background-b.",
    );
  }

  if (hasA !== hasB) {
    const missing = hasA ? "--background-b" : "--background-a";
    throw new CliUsageError(
      `Flags --background-a and --background-b must be provided together; missing ${missing}.`,
    );
  }

  const strategy = parseBackgroundStrategy(
    typeof values["background-strategy"] === "string"
      ? values["background-strategy"]
      : "border-mean",
  );

  const validateBackground = values["validate-background"] === true;
  const backgroundBorderWidth =
    typeof values["background-border-width"] === "string"
      ? parsePositiveInteger(values["background-border-width"], "--background-border-width")
      : undefined;
  const backgroundThreshold =
    typeof values["background-threshold"] === "string"
      ? parseNumberInRange(values["background-threshold"], "--background-threshold", 0, 1)
      : undefined;

  if (
    !validateBackground &&
    (backgroundBorderWidth !== undefined || backgroundThreshold !== undefined)
  ) {
    throw new CliUsageError(
      "--background-border-width and --background-threshold require --validate-background.",
    );
  }

  const thresholdLow = values["threshold-low"];
  const thresholdHigh = values["threshold-high"];
  if ((typeof thresholdLow === "string") !== (typeof thresholdHigh === "string")) {
    throw new CliUsageError(
      "Flags --threshold-low and --threshold-high must be provided together.",
    );
  }
  let threshold: ReconstructThresholdOptions | undefined;
  if (typeof thresholdLow === "string" && typeof thresholdHigh === "string") {
    const alphaLow = parseNumberInRange(thresholdLow, "--threshold-low", 0, 1);
    const alphaHigh = parseNumberInRange(thresholdHigh, "--threshold-high", 0, 1);
    if (alphaLow >= alphaHigh) {
      throw new CliUsageError("--threshold-low must be strictly less than --threshold-high.");
    }
    threshold = { alphaLow, alphaHigh };
  }

  const noiseRemoval =
    typeof values["noise-removal"] === "string"
      ? parsePositiveInteger(values["noise-removal"], "--noise-removal")
      : undefined;
  let noiseConnectivity: 4 | 8 = 4;
  if (typeof values["noise-connectivity"] === "string") {
    noiseConnectivity = parseConnectivity(values["noise-connectivity"], "--noise-connectivity");
    if (noiseRemoval === undefined) {
      throw new CliUsageError("--noise-connectivity requires --noise-removal.");
    }
  }

  const medianFilter =
    typeof values["median-filter"] === "string"
      ? parseOddPositiveInteger(values["median-filter"], "--median-filter")
      : undefined;

  let morphology: ReconstructMorphologyOptions | undefined;
  const morphologyOpen = values["morphology-open"];
  const morphologyClosing = values["morphology-closing"];
  if (typeof morphologyOpen === "string" || typeof morphologyClosing === "string") {
    morphology = {
      ...(typeof morphologyOpen === "string"
        ? { opening: parseStructuringElement(morphologyOpen, "--morphology-open") }
        : {}),
      ...(typeof morphologyClosing === "string"
        ? { closing: parseStructuringElement(morphologyClosing, "--morphology-closing") }
        : {}),
    };
  }

  const decontaminationBackground = values["decontaminate-background"];
  const decontaminationStrength = values["decontaminate-strength"];
  const decontaminationDistance = values["decontaminate-distance"];
  if (typeof decontaminationStrength === "string" || typeof decontaminationDistance === "string") {
    if (typeof decontaminationBackground !== "string") {
      throw new CliUsageError(
        "--decontaminate-strength and --decontaminate-distance require --decontaminate-background.",
      );
    }
  }
  let decontamination: ReconstructDecontaminationOptions | undefined;
  if (typeof decontaminationBackground === "string") {
    decontamination = {
      background: parseSrgbColor(decontaminationBackground, "--decontaminate-background"),
      strength:
        typeof decontaminationStrength === "string"
          ? parseNumberInRange(decontaminationStrength, "--decontaminate-strength", 0, 1)
          : undefined,
      distanceThreshold:
        typeof decontaminationDistance === "string"
          ? parseNumberInRange(decontaminationDistance, "--decontaminate-distance", 0, 1)
          : undefined,
    };
  }

  const trim = values.trim === true;
  let trimThreshold = 0.001;
  if (typeof values["trim-threshold"] === "string") {
    if (!trim) {
      throw new CliUsageError("--trim-threshold requires --trim.");
    }
    trimThreshold = parseNumberInRange(values["trim-threshold"], "--trim-threshold", 0, 1);
  }

  const verbose = values.verbose === true;
  const quiet = values.quiet === true;
  if (verbose && quiet) {
    throw new CliUsageError("--verbose and --quiet cannot be used together.");
  }

  return {
    inputA,
    inputB,
    output,
    backgroundMode: hasA && hasB ? "declared" : "auto",
    backgroundA:
      hasA && typeof backgroundA === "string"
        ? parseSrgbColor(backgroundA, "--background-a")
        : undefined,
    backgroundB:
      hasB && typeof backgroundB === "string"
        ? parseSrgbColor(backgroundB, "--background-b")
        : undefined,
    strategy,
    validateBackground,
    backgroundBorderWidth,
    backgroundThreshold,
    threshold,
    noiseRemoval,
    noiseConnectivity,
    medianFilter,
    morphology,
    decontamination,
    trim,
    trimThreshold,
    failOnUnreliableBackground: values["fail-on-unreliable-background"] === true,
    verbose,
    quiet,
  };
}

function validateAnalyzeOptions(
  values: Record<string, string | boolean | undefined>,
): ValidatedAnalyzeOptions {
  const input = requireString(values, "input");
  const strategy = parseBackgroundStrategy(
    typeof values.strategy === "string" ? values.strategy : "border-mean",
  );

  const borderWidth =
    typeof values["border-width"] === "string"
      ? parsePositiveInteger(values["border-width"], "--border-width")
      : undefined;

  const histogramBins =
    typeof values["histogram-bins"] === "string"
      ? parseIntegerInRange(values["histogram-bins"], "--histogram-bins", 2, 4096)
      : undefined;

  const verbose = values.verbose === true;
  const quiet = values.quiet === true;
  if (verbose && quiet) {
    throw new CliUsageError("--verbose and --quiet cannot be used together.");
  }

  return { input, strategy, borderWidth, histogramBins, verbose, quiet };
}
