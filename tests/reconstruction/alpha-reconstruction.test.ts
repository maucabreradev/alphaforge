import { describe, expect, it } from "vitest";
import { createLinearImageData } from "../color/test-linear-image.js";
import type { LinearImageData } from "../../src/color/index.js";
import { reconstructAlpha, AlphaReconstructionError } from "../../src/reconstruction/index.js";
import type { ReconstructAlphaOptions } from "../../src/reconstruction/index.js";
import {
  composeObservation,
  constantAlpha,
  constantForeground,
  createSeededRandom,
} from "./helpers.js";

const WHITE_BACKGROUND: readonly [number, number, number] = [1, 1, 1];
const BLACK_BACKGROUND: readonly [number, number, number] = [0, 0, 0];

function makeOptions(
  observation1: LinearImageData,
  background1: readonly [number, number, number],
  observation2: LinearImageData,
  background2: readonly [number, number, number],
): ReconstructAlphaOptions {
  return {
    input1: { observation: observation1, background: background1 },
    input2: { observation: observation2, background: background2 },
  };
}

describe("reconstructAlpha", () => {
  it("recovers fully opaque pixels as alpha = 1", () => {
    const observation1 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: BLACK_BACKGROUND,
    });

    const result = reconstructAlpha(
      makeOptions(observation1, WHITE_BACKGROUND, observation2, BLACK_BACKGROUND),
    );

    expect(result.data[0]).toBe(1);
  });

  it("recovers fully transparent pixels as alpha = 0", () => {
    const observation1 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(0),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(0),
      background: BLACK_BACKGROUND,
    });

    const result = reconstructAlpha(
      makeOptions(observation1, WHITE_BACKGROUND, observation2, BLACK_BACKGROUND),
    );

    expect(result.data[0]).toBe(0);
  });

  it("recovers semi-transparent pixels", () => {
    const foreground: readonly [number, number, number] = [0.4, 0.6, 0.8];
    const background1: readonly [number, number, number] = [1, 0, 0.2];
    const background2: readonly [number, number, number] = [0, 0.2, 1];
    const alpha = 0.5;

    const observation1 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: background1,
    });
    const observation2 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: background2,
    });

    const result = reconstructAlpha(
      makeOptions(observation1, background1, observation2, background2),
    );

    expect(result.data[0]).toBeCloseTo(alpha, 6);
  });

  it("recovers alpha for arbitrary foreground colors", () => {
    const width = 2;
    const height = 2;
    const foregrounds: readonly [number, number, number][] = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [0.5, 0.5, 0.5],
    ];
    const alpha = 0.6;

    const observation1 = composeObservation({
      width,
      height,
      foreground: (pixel) => foregrounds[pixel],
      alpha: constantAlpha(alpha),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width,
      height,
      foreground: (pixel) => foregrounds[pixel],
      alpha: constantAlpha(alpha),
      background: BLACK_BACKGROUND,
    });

    const result = reconstructAlpha(
      makeOptions(observation1, WHITE_BACKGROUND, observation2, BLACK_BACKGROUND),
    );

    for (let i = 0; i < foregrounds.length; i++) {
      expect(result.data[i]).toBeCloseTo(alpha, 6);
    }
  });

  it("recovers alpha for arbitrary background colors", () => {
    const foreground: readonly [number, number, number] = [0.1, 0.9, 0.5];
    const background1: readonly [number, number, number] = [0.2, 0.3, 0.4];
    const background2: readonly [number, number, number] = [0.8, 0.7, 0.1];
    const alpha = 0.75;

    const observation1 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: background1,
    });
    const observation2 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: background2,
    });

    const result = reconstructAlpha(
      makeOptions(observation1, background1, observation2, background2),
    );

    expect(result.data[0]).toBeCloseTo(alpha, 6);
  });

  it("recovers alpha for configurable non-extreme backgrounds", () => {
    const foreground: readonly [number, number, number] = [0.3, 0.6, 0.9];
    const background1: readonly [number, number, number] = [1, 1, 1];
    const background2: readonly [number, number, number] = [0.04, 0.04, 0.04];
    const alpha = 0.35;

    const observation1 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: background1,
    });
    const observation2 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: background2,
    });

    const result = reconstructAlpha(
      makeOptions(observation1, background1, observation2, background2),
    );

    expect(result.data[0]).toBeCloseTo(alpha, 6);
  });

  it("excludes channels whose background denominator is at or below EPSILON", () => {
    const foreground: readonly [number, number, number] = [0.2, 0.3, 0.7];
    const background1: readonly [number, number, number] = [0.5, 0.5, 0.5];
    const background2: readonly [number, number, number] = [0.5 + 0.5e-6, 0.5 + 0.5e-6, 0.2];
    const alpha = 0.3;

    const observation1 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: background1,
    });
    const observation2 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: background2,
    });

    const result = reconstructAlpha(
      makeOptions(observation1, background1, observation2, background2),
    );

    expect(result.data[0]).toBeCloseTo(alpha, 6);
  });

  it("excludes channels whose background denominator is zero", () => {
    const foreground: readonly [number, number, number] = [0.7, 0.2, 0.5];
    const background1: readonly [number, number, number] = [0.5, 0.2, 0.8];
    const background2: readonly [number, number, number] = [0.5, 0.8, 0.2];
    const alpha = 0.55;

    const observation1 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: background1,
    });
    const observation2 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: background2,
    });

    const result = reconstructAlpha(
      makeOptions(observation1, background1, observation2, background2),
    );

    expect(result.data[0]).toBeCloseTo(alpha, 6);
  });

  it("throws when all background channels differ by at most EPSILON", () => {
    const foreground: readonly [number, number, number] = [0.2, 0.3, 0.7];
    const background1: readonly [number, number, number] = [0.1, 0.2, 0.3];
    const background2: readonly [number, number, number] = [
      0.1 + 0.5e-6,
      0.2 + 0.5e-6,
      0.3 + 0.5e-6,
    ];

    const observation1 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(0.5),
      background: background1,
    });
    const observation2 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(0.5),
      background: background2,
    });

    expect(() =>
      reconstructAlpha(makeOptions(observation1, background1, observation2, background2)),
    ).toThrow(AlphaReconstructionError);
  });

  it("clamps reconstructed alpha to [0, 1]", () => {
    // Physically inconsistent observations that would produce alpha > 1.
    const highCase: ReconstructAlphaOptions = {
      input1: {
        observation: createLinearImageData({
          width: 1,
          height: 1,
          data: new Float32Array([0, 0, 0, 1]),
        }),
        background: [1, 0, 0],
      },
      input2: {
        observation: createLinearImageData({
          width: 1,
          height: 1,
          data: new Float32Array([0.5, 0, 0, 1]),
        }),
        background: [0, 0, 0],
      },
    };

    // Physically inconsistent observations that would produce alpha < 0.
    const lowCase: ReconstructAlphaOptions = {
      input1: {
        observation: createLinearImageData({
          width: 1,
          height: 1,
          data: new Float32Array([0, 0, 0, 1]),
        }),
        background: [0, 0, 0],
      },
      input2: {
        observation: createLinearImageData({
          width: 1,
          height: 1,
          data: new Float32Array([1, 0, 0, 1]),
        }),
        background: [0.5, 0, 0],
      },
    };

    expect(reconstructAlpha(highCase).data[0]).toBe(1);
    expect(reconstructAlpha(lowCase).data[0]).toBe(0);
  });

  it("produces deterministic output for identical inputs", () => {
    const foreground: readonly [number, number, number] = [0.3, 0.6, 0.9];
    const background1: readonly [number, number, number] = [0.9, 0.1, 0.4];
    const background2: readonly [number, number, number] = [0.1, 0.8, 0.7];
    const alpha = 0.4;

    const observation1 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: background1,
    });
    const observation2 = composeObservation({
      width: 4,
      height: 4,
      foreground: constantForeground(foreground),
      alpha: constantAlpha(alpha),
      background: background2,
    });

    const options = makeOptions(observation1, background1, observation2, background2);
    const resultA = reconstructAlpha(options);
    const resultB = reconstructAlpha(options);

    expect(resultA.data).toEqual(resultB.data);
    expect(resultA.data).toBeInstanceOf(Float32Array);
    expect(resultA.format).toBe("alpha");
    expect(resultA.channels).toBe(1);
  });

  it("throws when observations have different dimensions", () => {
    const observation1 = composeObservation({
      width: 2,
      height: 2,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 3,
      height: 2,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: BLACK_BACKGROUND,
    });

    expect(() =>
      reconstructAlpha(makeOptions(observation1, WHITE_BACKGROUND, observation2, BLACK_BACKGROUND)),
    ).toThrow(AlphaReconstructionError);
  });

  it("throws when an observation is not in linear-rgba8 format", () => {
    const observation1 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: BLACK_BACKGROUND,
    });

    const malformed = {
      ...observation1,
      format: "rgba8" as const,
    } as unknown as LinearImageData;

    expect(() =>
      reconstructAlpha(makeOptions(malformed, WHITE_BACKGROUND, observation2, BLACK_BACKGROUND)),
    ).toThrow(AlphaReconstructionError);
  });

  it("throws when an observation has the wrong number of channels", () => {
    const observation1 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: BLACK_BACKGROUND,
    });

    const malformed = {
      ...observation1,
      channels: 3,
      data: new Float32Array(3),
    } as unknown as LinearImageData;

    expect(() =>
      reconstructAlpha(makeOptions(malformed, WHITE_BACKGROUND, observation2, BLACK_BACKGROUND)),
    ).toThrow(AlphaReconstructionError);
  });

  it("throws when an observation buffer size does not match dimensions", () => {
    const observation1 = createLinearImageData({
      width: 2,
      height: 2,
      data: new Float32Array(4),
    });
    const observation2 = composeObservation({
      width: 2,
      height: 2,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: BLACK_BACKGROUND,
    });

    expect(() =>
      reconstructAlpha(makeOptions(observation1, WHITE_BACKGROUND, observation2, BLACK_BACKGROUND)),
    ).toThrow(AlphaReconstructionError);
  });

  it("throws when observation values are outside [0, 1]", () => {
    const observation1 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: BLACK_BACKGROUND,
    });

    observation1.data[0] = -0.1;

    expect(() =>
      reconstructAlpha(makeOptions(observation1, WHITE_BACKGROUND, observation2, BLACK_BACKGROUND)),
    ).toThrow(AlphaReconstructionError);
  });

  it("throws when observation values are not finite", () => {
    const observation1 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: BLACK_BACKGROUND,
    });

    observation1.data[0] = Number.NaN;

    expect(() =>
      reconstructAlpha(makeOptions(observation1, WHITE_BACKGROUND, observation2, BLACK_BACKGROUND)),
    ).toThrow(AlphaReconstructionError);
  });

  it("throws when background values are outside [0, 1]", () => {
    const observation1 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: BLACK_BACKGROUND,
    });

    expect(() =>
      reconstructAlpha(makeOptions(observation1, [-0.1, 0, 0], observation2, BLACK_BACKGROUND)),
    ).toThrow(AlphaReconstructionError);
  });

  it("throws when background values are not finite", () => {
    const observation1 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([1, 0, 0]),
      alpha: constantAlpha(1),
      background: BLACK_BACKGROUND,
    });

    expect(() =>
      reconstructAlpha(
        makeOptions(observation1, [Number.NaN, 0, 0], observation2, BLACK_BACKGROUND),
      ),
    ).toThrow(AlphaReconstructionError);
  });

  it("does not mutate the input observations", () => {
    const observation1 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([0.2, 0.4, 0.6]),
      alpha: constantAlpha(0.5),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width: 1,
      height: 1,
      foreground: constantForeground([0.2, 0.4, 0.6]),
      alpha: constantAlpha(0.5),
      background: BLACK_BACKGROUND,
    });

    const original1 = new Float32Array(observation1.data);
    const original2 = new Float32Array(observation2.data);

    reconstructAlpha(makeOptions(observation1, WHITE_BACKGROUND, observation2, BLACK_BACKGROUND));

    expect(observation1.data).toEqual(original1);
    expect(observation2.data).toEqual(original2);
  });

  it("matches generated reference alpha over thousands of randomized pixels", () => {
    const width = 100;
    const height = 100;
    const pixelCount = width * height;
    const random = createSeededRandom(12345);
    const background1: readonly [number, number, number] = [1, 1, 1];
    const background2: readonly [number, number, number] = [0, 0, 0];

    const foregrounds = new Float32Array(pixelCount * 3);
    const alphas = new Float32Array(pixelCount);

    for (let i = 0; i < pixelCount; i++) {
      foregrounds[i * 3] = random();
      foregrounds[i * 3 + 1] = random();
      foregrounds[i * 3 + 2] = random();
      alphas[i] = random();
    }

    const observation1 = composeObservation({
      width,
      height,
      foreground: (pixel) => [
        foregrounds[pixel * 3],
        foregrounds[pixel * 3 + 1],
        foregrounds[pixel * 3 + 2],
      ],
      alpha: (pixel) => alphas[pixel],
      background: background1,
    });
    const observation2 = composeObservation({
      width,
      height,
      foreground: (pixel) => [
        foregrounds[pixel * 3],
        foregrounds[pixel * 3 + 1],
        foregrounds[pixel * 3 + 2],
      ],
      alpha: (pixel) => alphas[pixel],
      background: background2,
    });

    const result = reconstructAlpha(
      makeOptions(observation1, background1, observation2, background2),
    );

    expect(result.data).toHaveLength(pixelCount);
    for (let i = 0; i < pixelCount; i++) {
      expect(result.data[i]).toBeCloseTo(alphas[i], 5);
    }
  });
});
