import { describe, expect, it } from "vitest";
import { buildPipelineOptions, listCleanupStages } from "../../cli/src/options/map-pipeline.js";
import type { ValidatedReconstructOptions } from "../../cli/src/parse/args.js";
import type { ResolvedBackgrounds } from "../../cli/src/options/background.js";

function baseOptions(
  overrides: Partial<ValidatedReconstructOptions> = {},
): ValidatedReconstructOptions {
  return {
    inputA: "a.png",
    inputB: "b.png",
    output: "o.png",
    backgroundMode: "declared",
    backgroundA: { r: 255, g: 255, b: 255 },
    backgroundB: { r: 0, g: 0, b: 0 },
    strategy: "border-mean",
    validateBackground: false,
    noiseConnectivity: 4,
    trim: false,
    trimThreshold: 0.001,
    failOnUnreliableBackground: false,
    verbose: false,
    quiet: false,
    ...overrides,
  };
}

const BACKGROUNDS: ResolvedBackgrounds = {
  source: "declared",
  backgroundA: [1, 1, 1],
  backgroundB: [0, 0, 0],
};

describe("buildPipelineOptions", () => {
  it("maps inputs and backgrounds", () => {
    const options = buildPipelineOptions(baseOptions(), BACKGROUNDS);
    expect(options.observationAPath).toBe("a.png");
    expect(options.observationBPath).toBe("b.png");
    expect(options.backgroundA).toEqual([1, 1, 1]);
    expect(options.backgroundB).toEqual([0, 0, 0]);
    expect(options.cleanup).toBeUndefined();
    expect(options.trim).toBeUndefined();
    expect(options.backgroundValidation).toBeUndefined();
  });

  it("omits cleanup when no cleanup flags are present", () => {
    const options = buildPipelineOptions(baseOptions(), BACKGROUNDS);
    expect(options.cleanup).toBeUndefined();
  });

  it("maps threshold options", () => {
    const options = buildPipelineOptions(
      baseOptions({ threshold: { alphaLow: 0.05, alphaHigh: 0.95 } }),
      BACKGROUNDS,
    );
    expect(options.cleanup?.threshold).toEqual({ alphaLow: 0.05, alphaHigh: 0.95 });
  });

  it("maps noise removal with connectivity", () => {
    const options = buildPipelineOptions(
      baseOptions({ noiseRemoval: 4, noiseConnectivity: 8 }),
      BACKGROUNDS,
    );
    expect(options.cleanup?.noiseRemoval).toEqual({ maxArtifactSize: 4, connectivity: 8 });
  });

  it("maps the alpha median filter window", () => {
    const options = buildPipelineOptions(baseOptions({ medianFilter: 3 }), BACKGROUNDS);
    expect(options.cleanup?.alphaMedianFilter).toEqual({ windowSize: 3 });
  });

  it("maps morphology elements", () => {
    const options = buildPipelineOptions(
      baseOptions({
        morphology: {
          opening: { shape: "disk", radius: 3 },
          closing: { shape: "cross", radius: 1 },
        },
      }),
      BACKGROUNDS,
    );
    expect(options.cleanup?.morphology).toEqual({
      opening: { shape: "disk", radius: 3 },
      closing: { shape: "cross", radius: 1 },
    });
  });

  it("maps decontamination with the resolved background", () => {
    const options = buildPipelineOptions(
      baseOptions({
        decontamination: { background: { r: 10, g: 20, b: 30 }, strength: 0.7 },
      }),
      { ...BACKGROUNDS, decontaminationBackground: [0.1, 0.2, 0.3] },
    );
    expect(options.cleanup?.colorDecontamination).toEqual({
      background: [0.1, 0.2, 0.3],
      strength: 0.7,
    });
  });

  it("omits decontamination when the resolved background is missing", () => {
    const options = buildPipelineOptions(
      baseOptions({ decontamination: { background: { r: 10, g: 20, b: 30 } } }),
      BACKGROUNDS,
    );
    expect(options.cleanup?.colorDecontamination).toBeUndefined();
  });

  it("maps trim", () => {
    const options = buildPipelineOptions(
      baseOptions({ trim: true, trimThreshold: 0.5 }),
      BACKGROUNDS,
    );
    expect(options.trim?.alphaThreshold).toBe(0.5);
  });

  it("maps background validation options", () => {
    const options = buildPipelineOptions(
      baseOptions({ validateBackground: true, backgroundBorderWidth: 6, backgroundThreshold: 0.1 }),
      BACKGROUNDS,
    );
    expect(options.backgroundValidation).toEqual({ borderWidth: 6, threshold: 0.1 });
  });

  it("maps background validation without optional values", () => {
    const options = buildPipelineOptions(baseOptions({ validateBackground: true }), BACKGROUNDS);
    expect(options.backgroundValidation).toEqual({});
  });
});

describe("listCleanupStages", () => {
  it("returns an empty list when no stages are enabled", () => {
    expect(listCleanupStages(baseOptions())).toEqual([]);
  });

  it("lists enabled stages in pipeline order", () => {
    const stages = listCleanupStages(
      baseOptions({
        threshold: { alphaLow: 0, alphaHigh: 1 },
        noiseRemoval: 2,
        medianFilter: 3,
        morphology: {
          opening: { shape: "disk", radius: 1 },
          closing: { shape: "disk", radius: 1 },
        },
        decontamination: { background: { r: 0, g: 0, b: 0 } },
      }),
    );
    expect(stages).toEqual([
      "threshold",
      "noiseRemoval",
      "alphaMedianFilter",
      "morphology (opening)",
      "morphology (closing)",
      "colorDecontamination",
    ]);
  });
});
