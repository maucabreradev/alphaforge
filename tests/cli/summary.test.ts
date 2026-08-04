import { describe, expect, it } from "vitest";
import { buildVerboseSummary } from "../../cli/src/options/summary.js";

describe("buildVerboseSummary", () => {
  it("renders an auto-detected background with confidence", () => {
    const text = buildVerboseSummary({
      source: "auto",
      strategy: "border-mean",
      backgroundA: [1, 1, 1],
      backgroundB: [0, 0, 0],
      confidenceA: 0.9876,
      confidenceB: 0.5,
      cleanupStages: [],
      trimEnabled: false,
      width: 256,
      height: 256,
    });
    expect(text).toContain("Background: auto-detected (strategy: border-mean)");
    expect(text).toContain("A: (1.0000, 1.0000, 1.0000), confidence 0.9876");
    expect(text).toContain("B: (0.0000, 0.0000, 0.0000), confidence 0.5000");
    expect(text).toContain("Cleanup stages: none");
    expect(text).toContain("Trim: disabled");
    expect(text).toContain("Output: 256x256 px");
  });

  it("renders declared backgrounds without confidence", () => {
    const text = buildVerboseSummary({
      source: "declared",
      strategy: "histogram-peak",
      backgroundA: [0.25, 0.5, 0.75],
      backgroundB: [0.1, 0.2, 0.3],
      cleanupStages: ["threshold", "noiseRemoval"],
      trimEnabled: true,
      trimThreshold: 0.02,
      width: 197,
      height: 180,
      crop: { x: 30, y: 20, width: 197, height: 180 },
    });
    expect(text).toContain("Background: declared (strategy: histogram-peak)");
    expect(text).toContain("A: (0.2500, 0.5000, 0.7500)");
    expect(text).not.toContain("confidence");
    expect(text).toContain("Cleanup stages: threshold, noiseRemoval");
    expect(text).toContain("Trim: enabled (alpha threshold 0.0200)");
    expect(text).toContain("Crop: x=30, y=20, 197x180");
  });

  it("ends with a newline", () => {
    const text = buildVerboseSummary({
      source: "declared",
      strategy: "border-mean",
      backgroundA: [0, 0, 0],
      backgroundB: [1, 1, 1],
      cleanupStages: [],
      trimEnabled: false,
      width: 1,
      height: 1,
    });
    expect(text.endsWith("\n")).toBe(true);
  });
});
