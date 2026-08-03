import { describe, expect, it } from "vitest";
import { reconstructAlpha, reconstructForeground } from "../../src/reconstruction/index.js";
import type { AlphaChannelData } from "../../src/reconstruction/index.js";
import { cleanup } from "../../src/cleanup/cleanup.js";
import {
  composeObservation,
  constantAlpha,
  constantForeground,
} from "../reconstruction/helpers.js";
import type { LinearImageData } from "../../src/color/index.js";

const WHITE_BACKGROUND: readonly [number, number, number] = [1, 1, 1];
const BLACK_BACKGROUND: readonly [number, number, number] = [0, 0, 0];

function reconstructAlphaFromObservations(
  observation1: LinearImageData,
  observation2: LinearImageData,
) {
  return reconstructAlpha({
    input1: { observation: observation1, background: WHITE_BACKGROUND },
    input2: { observation: observation2, background: BLACK_BACKGROUND },
  });
}

describe("cleanup integration with reconstruction pipeline", () => {
  it("chains reconstructAlpha -> reconstructForeground -> cleanup deterministically", () => {
    const foreground: readonly [number, number, number] = [0.4, 0.6, 0.8];
    const alpha = 0.5;

    const observation1 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: BLACK_BACKGROUND,
    });

    const reconstructedAlpha = reconstructAlphaFromObservations(observation1, observation2);
    const reconstructedForeground = reconstructForeground({
      inputs: [
        { observation: observation1, background: WHITE_BACKGROUND },
        { observation: observation2, background: BLACK_BACKGROUND },
      ],
      alpha: reconstructedAlpha,
    });

    const cleaned = cleanup({
      alpha: reconstructedAlpha,
      foreground: reconstructedForeground,
      threshold: { alphaLow: 0.05, alphaHigh: 0.95 },
      noiseRemoval: { maxArtifactSize: 2, connectivity: 4 },
      morphology: { closing: { shape: "square", radius: 1 } },
    });

    expect(cleaned.alpha.width).toBe(4);
    expect(cleaned.alpha.height).toBe(4);
    expect(cleaned.alpha.channels).toBe(1);
    expect(cleaned.alpha.format).toBe("alpha");
    expect(cleaned.foreground).toBeDefined();
    expect(cleaned.foreground!.width).toBe(4);
    expect(cleaned.foreground!.height).toBe(4);
    expect(cleaned.foreground!.channels).toBe(3);
    expect(cleaned.foreground!.format).toBe("linear-rgb");
  });

  it("produces deterministic results for identical reconstruction inputs", () => {
    const foreground: readonly [number, number, number] = [0.3, 0.6, 0.9];
    const alpha = 0.4;

    const observation1 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: BLACK_BACKGROUND,
    });

    const run = () => {
      const reconstructedAlpha = reconstructAlphaFromObservations(observation1, observation2);
      const reconstructedForeground = reconstructForeground({
        inputs: [
          { observation: observation1, background: WHITE_BACKGROUND },
          { observation: observation2, background: BLACK_BACKGROUND },
        ],
        alpha: reconstructedAlpha,
      });
      return cleanup({
        alpha: reconstructedAlpha,
        foreground: reconstructedForeground,
        threshold: { alphaLow: 0.05, alphaHigh: 0.95 },
      });
    };

    const first = run();
    const second = run();

    expect(first.alpha.data).toEqual(second.alpha.data);
    expect(first.foreground!.data).toEqual(second.foreground!.data);
  });

  it("does not mutate outputs from reconstruction", () => {
    const foreground: readonly [number, number, number] = [0.4, 0.6, 0.8];
    const alpha = 0.5;

    const observation1 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: BLACK_BACKGROUND,
    });

    const reconstructedAlpha = reconstructAlphaFromObservations(observation1, observation2);
    const reconstructedForeground = reconstructForeground({
      inputs: [
        { observation: observation1, background: WHITE_BACKGROUND },
        { observation: observation2, background: BLACK_BACKGROUND },
      ],
      alpha: reconstructedAlpha,
    });

    const originalAlpha = new Float32Array(reconstructedAlpha.data);
    const originalForeground = new Float32Array(reconstructedForeground.data);

    cleanup({
      alpha: reconstructedAlpha,
      foreground: reconstructedForeground,
      threshold: { alphaLow: 0.05, alphaHigh: 0.95 },
      noiseRemoval: { maxArtifactSize: 2, connectivity: 4 },
      morphology: { closing: { shape: "square", radius: 1 } },
    });

    expect(reconstructedAlpha.data).toEqual(originalAlpha);
    expect(reconstructedForeground.data).toEqual(originalForeground);
  });

  it("does not mutate the original observations", () => {
    const foreground: readonly [number, number, number] = [0.4, 0.6, 0.8];
    const alpha = 0.5;

    const observation1 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: BLACK_BACKGROUND,
    });

    const originalObservation1 = new Float32Array(observation1.data);
    const originalObservation2 = new Float32Array(observation2.data);

    const reconstructedAlpha = reconstructAlphaFromObservations(observation1, observation2);
    const reconstructedForeground = reconstructForeground({
      inputs: [
        { observation: observation1, background: WHITE_BACKGROUND },
        { observation: observation2, background: BLACK_BACKGROUND },
      ],
      alpha: reconstructedAlpha,
    });
    cleanup({
      alpha: reconstructedAlpha,
      foreground: reconstructedForeground,
      threshold: { alphaLow: 0.05, alphaHigh: 0.95 },
    });

    expect(observation1.data).toEqual(originalObservation1);
    expect(observation2.data).toEqual(originalObservation2);
  });

  it("accepts only the alpha channel without requiring a foreground image", () => {
    const foreground: readonly [number, number, number] = [0.4, 0.6, 0.8];
    const alpha = 0.5;

    const observation1 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: BLACK_BACKGROUND,
    });

    const reconstructedAlpha = reconstructAlphaFromObservations(observation1, observation2);
    const result = cleanup({
      alpha: reconstructedAlpha,
      threshold: { alphaLow: 0.05, alphaHigh: 0.95 },
    });

    expect(result.alpha.width).toBe(4);
    expect(result.alpha.height).toBe(4);
    expect(result.foreground).toBeUndefined();
  });

  it("rejects mismatched dimensions between alpha and foreground", () => {
    const foreground: readonly [number, number, number] = [0.4, 0.6, 0.8];
    const alpha = 0.5;

    const observation1 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: BLACK_BACKGROUND,
    });

    const reconstructedAlpha = reconstructAlphaFromObservations(observation1, observation2);
    const reconstructedForeground = reconstructForeground({
      inputs: [
        { observation: observation1, background: WHITE_BACKGROUND },
        { observation: observation2, background: BLACK_BACKGROUND },
      ],
      alpha: reconstructedAlpha,
    });

    const mismatchedAlpha = {
      ...reconstructedAlpha,
      width: 2,
      height: 2,
    };

    expect(() =>
      cleanup({
        alpha: mismatchedAlpha,
        foreground: reconstructedForeground,
      }),
    ).toThrow();
  });

  it("applies the alpha median filter as part of the cleanup pipeline", () => {
    const foreground: readonly [number, number, number] = [0.4, 0.6, 0.8];

    const alphaData = new Float32Array(16).fill(1);
    alphaData[0] = 0; // single-pixel noise in a corner

    const observation1 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: (pixel) => alphaData[pixel],
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: (pixel) => alphaData[pixel],
      background: BLACK_BACKGROUND,
    });

    const reconstructedAlpha = reconstructAlphaFromObservations(observation1, observation2);
    const reconstructedForeground = reconstructForeground({
      inputs: [
        { observation: observation1, background: WHITE_BACKGROUND },
        { observation: observation2, background: BLACK_BACKGROUND },
      ],
      alpha: reconstructedAlpha,
    });

    const cleaned = cleanup({
      alpha: reconstructedAlpha,
      foreground: reconstructedForeground,
      alphaMedianFilter: { windowSize: 3 },
    });

    expect(cleaned.alpha.width).toBe(4);
    expect(cleaned.alpha.height).toBe(4);
    expect(cleaned.foreground).toBeDefined();
  });

  it("applies color decontamination as part of the cleanup pipeline", () => {
    const foreground: readonly [number, number, number] = [0.4, 0.6, 0.8];

    const observation1 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(0.5),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(0.5),
      background: BLACK_BACKGROUND,
    });

    const reconstructedAlpha = reconstructAlphaFromObservations(observation1, observation2);
    const reconstructedForeground = reconstructForeground({
      inputs: [
        { observation: observation1, background: WHITE_BACKGROUND },
        { observation: observation2, background: BLACK_BACKGROUND },
      ],
      alpha: reconstructedAlpha,
    });

    const cleaned = cleanup({
      alpha: reconstructedAlpha,
      foreground: reconstructedForeground,
      colorDecontamination: { background: WHITE_BACKGROUND, strength: 0.5 },
    });

    expect(cleaned.alpha.width).toBe(4);
    expect(cleaned.alpha.height).toBe(4);
    expect(cleaned.foreground).toBeDefined();
  });

  it("throws when color decontamination is requested without a foreground image", () => {
    const alpha: AlphaChannelData = {
      width: 4,
      height: 4,
      channels: 1,
      format: "alpha",
      data: new Float32Array(16).fill(0.5),
    };

    expect(() =>
      cleanup({
        alpha,
        colorDecontamination: { background: WHITE_BACKGROUND },
      }),
    ).toThrow("colorDecontamination requires a foreground image to be provided.");
  });
});
