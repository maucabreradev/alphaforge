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
  exportPng,
  ExportError,
  measureBackgroundColor,
  validateBackgroundColors,
  assertBackgroundColorsValid,
  BackgroundMismatchError,
  DEFAULT_BACKGROUND_BORDER_WIDTH,
  DEFAULT_BACKGROUND_MISMATCH_THRESHOLD,
} from "../src/index.js";

describe("alphaforge", () => {
  it("exports a version constant", () => {
    expect(VERSION).toBe("0.1.0");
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
});
