import { describe, expect, it } from "vitest";

const COMPOSITE_URL = new URL("../../benchmarks/fixtures/generators/composite.mjs", import.meta.url)
  .href;

const {
  DEFAULT_EDGE_TOLERANCE,
  applyContamination,
  composeObservation,
  contaminateColorSpill,
  renderForeground,
} = await import(COMPOSITE_URL);

const WIDTH = 8;
const HEIGHT = 8;
const BLACK: readonly [number, number, number] = [0, 0, 0];
const WHITE: readonly [number, number, number] = [1, 1, 1];

function filledAlpha(value: number): Float32Array {
  return new Float32Array(WIDTH * HEIGHT).fill(value);
}

function filledForeground(color: readonly [number, number, number]): Float32Array {
  const data = new Float32Array(WIDTH * HEIGHT * 3);
  for (let index = 0; index < WIDTH * HEIGHT; index += 1) {
    const offset = index * 3;
    data[offset] = color[0];
    data[offset + 1] = color[1];
    data[offset + 2] = color[2];
  }
  return data;
}

describe("Porter-Duff over compositing", () => {
  it("returns the background when alpha is 0", () => {
    const foreground = filledForeground([0.8, 0.2, 0.5]);
    const observation = composeObservation(filledAlpha(0), foreground, BLACK, WIDTH, HEIGHT);

    expect(observation.length).toBe(WIDTH * HEIGHT * 4);
    for (let index = 0; index < WIDTH * HEIGHT; index += 1) {
      const offset = index * 4;
      expect(observation[offset]).toBeCloseTo(0, 6);
      expect(observation[offset + 1]).toBeCloseTo(0, 6);
      expect(observation[offset + 2]).toBeCloseTo(0, 6);
      expect(observation[offset + 3]).toBe(1);
    }
  });

  it("returns the foreground when alpha is 1", () => {
    const foreground = filledForeground([0.8, 0.2, 0.5]);
    const observation = composeObservation(filledAlpha(1), foreground, BLACK, WIDTH, HEIGHT);

    for (let index = 0; index < WIDTH * HEIGHT; index += 1) {
      const offset = index * 4;
      expect(observation[offset]).toBeCloseTo(0.8, 6);
      expect(observation[offset + 1]).toBeCloseTo(0.2, 6);
      expect(observation[offset + 2]).toBeCloseTo(0.5, 6);
    }
  });

  it("computes the midpoint for alpha 0.5", () => {
    const foreground = filledForeground([0.8, 0.2, 0.5]);
    const observation = composeObservation(filledAlpha(0.5), foreground, WHITE, WIDTH, HEIGHT);

    for (let index = 0; index < WIDTH * HEIGHT; index += 1) {
      const offset = index * 4;
      expect(observation[offset]).toBeCloseTo(0.9, 6); // 0.5 * 0.8 + 0.5 * 1
      expect(observation[offset + 1]).toBeCloseTo(0.6, 6); // 0.5 * 0.2 + 0.5 * 1
      expect(observation[offset + 2]).toBeCloseTo(0.75, 6); // 0.5 * 0.5 + 0.5 * 1
    }
  });

  it("is deterministic", () => {
    const foreground = filledForeground([0.8, 0.2, 0.5]);
    const first = composeObservation(filledAlpha(0.3), foreground, BLACK, WIDTH, HEIGHT);
    const second = composeObservation(filledAlpha(0.3), foreground, BLACK, WIDTH, HEIGHT);
    expect(second).toEqual(first);
  });

  it("does not mutate its inputs", () => {
    const alpha = filledAlpha(0.25);
    const foreground = filledForeground([0.8, 0.2, 0.5]);
    const alphaSnapshot = Float32Array.from(alpha);
    const foregroundSnapshot = Float32Array.from(foreground);
    composeObservation(alpha, foreground, BLACK, WIDTH, HEIGHT);
    expect(alpha).toEqual(alphaSnapshot);
    expect(foreground).toEqual(foregroundSnapshot);
  });

  it("rejects malformed inputs explicitly", () => {
    const alpha = filledAlpha(0.5);
    const foreground = filledForeground([0.8, 0.2, 0.5]);

    expect(() => composeObservation([0.5], foreground, BLACK, WIDTH, HEIGHT)).toThrow(TypeError);
    expect(() => composeObservation(alpha, new Float32Array(3), BLACK, WIDTH, HEIGHT)).toThrow(
      TypeError,
    );
    expect(() => composeObservation(alpha, foreground, [1, 1], WIDTH, HEIGHT)).toThrow(RangeError);
    expect(() => composeObservation(alpha, foreground, [0, 2, 0], WIDTH, HEIGHT)).toThrow(
      RangeError,
    );

    const outOfRange = filledAlpha(1.5);
    expect(() => composeObservation(outOfRange, foreground, BLACK, WIDTH, HEIGHT)).toThrow(
      RangeError,
    );
  });
});

describe("foreground rendering", () => {
  it("renders a solid foreground with the declared color", () => {
    const foreground = renderForeground({ type: "solid", color: [0.4, 0.6, 0.8] }, WIDTH, HEIGHT);
    expect(foreground.length).toBe(WIDTH * HEIGHT * 3);
    for (let index = 0; index < WIDTH * HEIGHT; index += 1) {
      const offset = index * 3;
      expect(foreground[offset]).toBeCloseTo(0.4, 6);
      expect(foreground[offset + 1]).toBeCloseTo(0.6, 6);
      expect(foreground[offset + 2]).toBeCloseTo(0.8, 6);
    }
  });

  it("renders a gradient that interpolates left to right", () => {
    const foreground = renderForeground(
      { type: "gradient", startColor: [0, 0, 0], endColor: [1, 0, 0] },
      WIDTH,
      HEIGHT,
    );
    expect(foreground[0]).toBeCloseTo(0, 6);
    expect(foreground[3]).toBeCloseTo(1 / 7, 6);
    expect(foreground[3 * WIDTH * 3 + 0]).toBeCloseTo(0, 6); // left edge, middle row
    expect(foreground[(WIDTH - 1) * 3]).toBeCloseTo(1, 6); // right edge
  });

  it("is deterministic and does not mutate its specification", () => {
    const spec = { type: "solid", color: [0.4, 0.6, 0.8] };
    const snapshot = structuredClone(spec);
    const first = renderForeground(spec, WIDTH, HEIGHT);
    const second = renderForeground(spec, WIDTH, HEIGHT);
    expect(second).toEqual(first);
    expect(spec).toEqual(snapshot);
  });

  it("rejects unsupported or malformed specifications", () => {
    expect(() => renderForeground({ type: "checker" }, WIDTH, HEIGHT)).toThrow(TypeError);
    expect(() => renderForeground({ type: "solid" }, WIDTH, HEIGHT)).toThrow(RangeError);
  });
});

describe("color spill contamination", () => {
  it("exports a quantization-justified edge tolerance", () => {
    expect(DEFAULT_EDGE_TOLERANCE).toBeCloseTo(1 / 255, 10);
  });

  it("shifts only semi-transparent edge pixels toward the background", () => {
    // A vertical strip: pixels x < 4 are opaque, x >= 4 are transparent,
    // and x = 4 forms a hard transition from 1 to 0. The contaminated edge
    // pixels are the semi-transparent neighbors of that transition.
    const alpha = new Float32Array(WIDTH * HEIGHT);
    for (let y = 0; y < HEIGHT; y += 1) {
      for (let x = 0; x < WIDTH; x += 1) {
        alpha[y * WIDTH + x] = x < 4 ? 1 : x === 4 ? 0.5 : 0;
      }
    }
    const foreground = filledForeground([0.8, 0.2, 0.5]);
    const observation = composeObservation(alpha, foreground, WHITE, WIDTH, HEIGHT);
    const contaminated = contaminateColorSpill(observation, alpha, WHITE, WIDTH, HEIGHT, 0.3);

    expect(contaminated).not.toEqual(observation);
    for (let index = 0; index < WIDTH * HEIGHT; index += 1) {
      const offset = index * 4;
      expect(contaminated[offset]).toBeGreaterThanOrEqual(observation[offset]);
      expect(contaminated[offset + 1]).toBeGreaterThanOrEqual(observation[offset + 1]);
      expect(contaminated[offset + 2]).toBeGreaterThanOrEqual(observation[offset + 2]);
      expect(contaminated[offset + 3]).toBe(1);
    }
  });

  it("does not modify fully opaque or fully transparent pixels", () => {
    const alpha = new Float32Array(WIDTH * HEIGHT);
    for (let y = 0; y < HEIGHT; y += 1) {
      for (let x = 0; x < WIDTH; x += 1) {
        alpha[y * WIDTH + x] = x < 4 ? 1 : x === 4 ? 0.5 : 0;
      }
    }
    const foreground = filledForeground([0.8, 0.2, 0.5]);
    const observation = composeObservation(alpha, foreground, WHITE, WIDTH, HEIGHT);
    const contaminated = contaminateColorSpill(observation, alpha, WHITE, WIDTH, HEIGHT, 0.3);

    for (let index = 0; index < WIDTH * HEIGHT; index += 1) {
      const offset = index * 4;
      const a = alpha[index];
      if (a === 0 || a === 1) {
        expect(contaminated[offset]).toBe(observation[offset]);
        expect(contaminated[offset + 1]).toBe(observation[offset + 1]);
        expect(contaminated[offset + 2]).toBe(observation[offset + 2]);
      }
    }
  });

  it("leaves a constant alpha image untouched", () => {
    const alpha = filledAlpha(0.5);
    const foreground = filledForeground([0.8, 0.2, 0.5]);
    const observation = composeObservation(alpha, foreground, WHITE, WIDTH, HEIGHT);
    const contaminated = contaminateColorSpill(observation, alpha, WHITE, WIDTH, HEIGHT, 0.3);
    expect(contaminated).toEqual(observation);
  });

  it("is deterministic and does not mutate its inputs", () => {
    const alpha = filledAlpha(0.25);
    const foreground = filledForeground([0.8, 0.2, 0.5]);
    const observation = composeObservation(alpha, foreground, WHITE, WIDTH, HEIGHT);
    const observationSnapshot = Float32Array.from(observation);

    const first = contaminateColorSpill(observation, alpha, WHITE, WIDTH, HEIGHT, 0.3);
    const second = contaminateColorSpill(observation, alpha, WHITE, WIDTH, HEIGHT, 0.3);
    expect(second).toEqual(first);
    expect(observation).toEqual(observationSnapshot);
  });

  it("increases the shift with strength", () => {
    const alpha = new Float32Array(WIDTH * HEIGHT);
    for (let y = 0; y < HEIGHT; y += 1) {
      for (let x = 0; x < WIDTH; x += 1) {
        alpha[y * WIDTH + x] = x < 4 ? 1 : x === 4 ? 0.5 : 0;
      }
    }
    const foreground = filledForeground([0.8, 0.2, 0.5]);
    const observation = composeObservation(alpha, foreground, WHITE, WIDTH, HEIGHT);

    const weak = contaminateColorSpill(observation, alpha, WHITE, WIDTH, HEIGHT, 0.1);
    const strong = contaminateColorSpill(observation, alpha, WHITE, WIDTH, HEIGHT, 0.9);
    let weakShift = 0;
    let strongShift = 0;
    for (let index = 0; index < WIDTH * HEIGHT * 4; index += 1) {
      weakShift += weak[index] - observation[index];
      strongShift += strong[index] - observation[index];
    }
    expect(strongShift).toBeGreaterThan(weakShift);
  });

  it("rejects invalid strengths and shapes", () => {
    const alpha = filledAlpha(0.5);
    const foreground = filledForeground([0.8, 0.2, 0.5]);
    const observation = composeObservation(alpha, foreground, WHITE, WIDTH, HEIGHT);

    expect(() => contaminateColorSpill(observation, alpha, WHITE, WIDTH, HEIGHT, 1.5)).toThrow(
      RangeError,
    );
    expect(() => contaminateColorSpill(observation, alpha, WHITE, WIDTH, HEIGHT, NaN)).toThrow(
      RangeError,
    );
    expect(() =>
      contaminateColorSpill(observation, new Float32Array(4), WHITE, WIDTH, HEIGHT, 0.3),
    ).toThrow(TypeError);
  });

  it("dispatches color-spill through applyContamination", () => {
    const alpha = filledAlpha(0.5);
    const foreground = filledForeground([0.8, 0.2, 0.5]);
    const observation = composeObservation(alpha, foreground, WHITE, WIDTH, HEIGHT);
    const applied = applyContamination(
      { type: "color-spill", strength: 0.3 },
      observation,
      alpha,
      WHITE,
      WIDTH,
      HEIGHT,
    );
    const direct = contaminateColorSpill(observation, alpha, WHITE, WIDTH, HEIGHT, 0.3);
    expect(applied).toEqual(direct);
  });

  it("rejects unknown contamination types", () => {
    expect(() =>
      applyContamination(
        { type: "explosion" },
        new Float32Array(4),
        filledAlpha(0.5),
        WHITE,
        WIDTH,
        HEIGHT,
      ),
    ).toThrow(TypeError);
  });
});
