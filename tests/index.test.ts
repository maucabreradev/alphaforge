import { describe, expect, it } from "vitest";
import {
  VERSION,
  srgbToLinear,
  linearToSrgb,
  reconstructAlpha,
  AlphaReconstructionError,
  reconstructForeground,
  ForegroundReconstructionError,
  cleanup,
  CleanupError,
  decontaminateForeground,
  DEFAULT_DECONTAMINATION_STRENGTH,
  DEFAULT_DECONTAMINATION_DISTANCE_THRESHOLD,
  exportPng,
  ExportError,
  measureBackgroundColor,
  validateBackgroundColors,
  assertBackgroundColorsValid,
  BackgroundMismatchError,
  DEFAULT_BACKGROUND_BORDER_WIDTH,
  DEFAULT_BACKGROUND_MISMATCH_THRESHOLD,
  reconstructPipeline,
  PipelineError,
  analyzeBackground,
  trimTransparentBorders,
  TrimError,
  DEFAULT_TRIM_ALPHA_THRESHOLD,
} from "../src/index.js";
import type {
  ReconstructPipelineOptions,
  ReconstructPipelineResult,
  ReconstructPipelineCleanupOptions,
  BackgroundAnalysisOptions,
  BackgroundAnalysisResult,
  BackgroundAnalysisStrategy,
  ColorDecontaminationOptions,
  TrimTransparentBordersOptions,
  TrimTransparentBordersResult,
  TrimRect,
} from "../src/index.js";

describe("alphaforge", () => {
  it("exports a version constant", () => {
    expect(VERSION).toBe("0.9.0");
  });

  it("exports color conversion functions", () => {
    expect(typeof srgbToLinear).toBe("function");
    expect(typeof linearToSrgb).toBe("function");
  });

  it("exports alpha reconstruction", () => {
    expect(typeof reconstructAlpha).toBe("function");
    expect(typeof AlphaReconstructionError).toBe("function");
  });

  it("exports foreground reconstruction", () => {
    expect(typeof reconstructForeground).toBe("function");
    expect(typeof ForegroundReconstructionError).toBe("function");
  });

  it("exports cleanup", () => {
    expect(typeof cleanup).toBe("function");
    expect(typeof CleanupError).toBe("function");
    expect(typeof decontaminateForeground).toBe("function");
    expect(typeof DEFAULT_DECONTAMINATION_STRENGTH).toBe("number");
    expect(typeof DEFAULT_DECONTAMINATION_DISTANCE_THRESHOLD).toBe("number");
  });

  it("exports cleanup type surface", () => {
    const options: ColorDecontaminationOptions = {
      background: [1, 1, 1],
      strength: 0.5,
      distanceThreshold: 0.2,
    };

    expect(options.background).toEqual([1, 1, 1]);
  });

  it("exports png export", () => {
    expect(typeof exportPng).toBe("function");
    expect(typeof ExportError).toBe("function");
  });

  it("exports background validation", () => {
    expect(typeof measureBackgroundColor).toBe("function");
    expect(typeof validateBackgroundColors).toBe("function");
    expect(typeof assertBackgroundColorsValid).toBe("function");
    expect(typeof BackgroundMismatchError).toBe("function");
    expect(typeof DEFAULT_BACKGROUND_BORDER_WIDTH).toBe("number");
    expect(typeof DEFAULT_BACKGROUND_MISMATCH_THRESHOLD).toBe("number");
  });

  it("exports pipeline", () => {
    expect(typeof reconstructPipeline).toBe("function");
    expect(typeof PipelineError).toBe("function");
  });

  it("exports background analysis", () => {
    expect(typeof analyzeBackground).toBe("function");
  });

  it("exports background analysis type surface", () => {
    const strategy: BackgroundAnalysisStrategy = "border-mean";
    const options: BackgroundAnalysisOptions = {
      borderWidth: 4,
      strategy,
    };
    const result: BackgroundAnalysisResult = {
      background: [0, 0, 0],
      strategy,
      variance: [0, 0, 0],
      range: [0, 0, 0],
      confidence: 1,
      sampleCount: 100,
      isReliable: true,
      concerns: [],
    };

    expect(options.strategy).toBe(strategy);
    expect(result.background).toEqual([0, 0, 0]);
  });

  it("exports pipeline type surface", () => {
    const cleanupOptions: ReconstructPipelineCleanupOptions = {
      threshold: { alphaLow: 0, alphaHigh: 1 },
    };
    const options: ReconstructPipelineOptions = {
      observationAPath: "a.png",
      observationBPath: "b.png",
      backgroundA: [1, 1, 1],
      backgroundB: [0, 0, 0],
      cleanup: cleanupOptions,
    };
    const result: ReconstructPipelineResult = {
      alpha: {
        width: 1,
        height: 1,
        channels: 1,
        format: "alpha",
        data: new Float32Array([1]),
      },
      foreground: {
        width: 1,
        height: 1,
        channels: 3,
        format: "linear-rgb",
        data: new Float32Array([0, 0, 0]),
      },
    };

    expect(options.cleanup).toBe(cleanupOptions);
    expect(result.alpha.data[0]).toBe(1);
  });

  it("exports transparent border trimming", () => {
    expect(typeof trimTransparentBorders).toBe("function");
    expect(typeof TrimError).toBe("function");
    expect(typeof DEFAULT_TRIM_ALPHA_THRESHOLD).toBe("number");
  });

  it("exports transparent border trimming type surface", () => {
    const options: TrimTransparentBordersOptions = {
      alpha: {
        width: 1,
        height: 1,
        channels: 1,
        format: "alpha",
        data: new Float32Array([1]),
      },
      foreground: {
        width: 1,
        height: 1,
        channels: 3,
        format: "linear-rgb",
        data: new Float32Array([0, 0, 0]),
      },
    };
    const result: TrimTransparentBordersResult = {
      ...options,
      crop: { x: 0, y: 0, width: 1, height: 1 },
    };
    const crop: TrimRect = result.crop;

    expect(crop.width).toBe(1);
  });
});
