import { describe, expect, it } from "vitest";
import {
  decontaminateForeground,
  DEFAULT_DECONTAMINATION_DISTANCE_THRESHOLD,
  DEFAULT_DECONTAMINATION_STRENGTH,
} from "../../src/cleanup/color-decontamination.js";
import type { ForegroundImageData, AlphaChannelData } from "../../src/reconstruction/index.js";

function createForeground(
  width: number,
  height: number,
  color: readonly [number, number, number],
): ForegroundImageData {
  const data = new Float32Array(width * height * 3);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 3] = color[0];
    data[i * 3 + 1] = color[1];
    data[i * 3 + 2] = color[2];
  }
  return { width, height, channels: 3, format: "linear-rgb", data };
}

function createAlpha(width: number, height: number, value: number): AlphaChannelData {
  const data = new Float32Array(width * height).fill(value);
  return { width, height, channels: 1, format: "alpha", data };
}

describe("decontaminateForeground", () => {
  it("returns a new foreground image with correct dimensions", () => {
    const foreground = createForeground(4, 4, [0.5, 0.5, 0.5]);
    const alpha = createAlpha(4, 4, 0.5);
    const result = decontaminateForeground(foreground, alpha, {
      background: [1, 1, 1],
    });

    expect(result.width).toBe(4);
    expect(result.height).toBe(4);
    expect(result.channels).toBe(3);
    expect(result.format).toBe("linear-rgb");
    expect(result.data).not.toBe(foreground.data);
  });

  it("does not modify fully opaque pixels", () => {
    const foreground = createForeground(4, 4, [0.8, 0.8, 0.8]);
    const alpha = createAlpha(4, 4, 1);
    const result = decontaminateForeground(foreground, alpha, {
      background: [1, 1, 1],
    });

    expect(result.data[0]).toBeCloseTo(0.8, 6);
    expect(result.data[1]).toBeCloseTo(0.8, 6);
    expect(result.data[2]).toBeCloseTo(0.8, 6);
  });

  it("does not modify fully transparent pixels when they match the background", () => {
    const foreground = createForeground(4, 4, [1, 1, 1]);
    const alpha = createAlpha(4, 4, 0);
    const result = decontaminateForeground(foreground, alpha, {
      background: [1, 1, 1],
    });

    expect(result.data[0]).toBeCloseTo(1, 6);
    expect(result.data[1]).toBeCloseTo(1, 6);
    expect(result.data[2]).toBeCloseTo(1, 6);
  });

  it("reduces background color in semi-transparent edge pixels", () => {
    const foreground = createForeground(1, 1, [0.9, 0.9, 0.9]);
    const alpha = createAlpha(1, 1, 0.5);
    const result = decontaminateForeground(foreground, alpha, {
      background: [1, 1, 1],
      strength: 1,
      distanceThreshold: 0.2,
    });

    expect(result.data[0]).toBeLessThan(0.9);
    expect(result.data[1]).toBeLessThan(0.9);
    expect(result.data[2]).toBeLessThan(0.9);
  });

  it("preserves foreground colors far from the background", () => {
    const foreground = createForeground(1, 1, [0.2, 0.4, 0.8]);
    const alpha = createAlpha(1, 1, 0.5);
    const result = decontaminateForeground(foreground, alpha, {
      background: [1, 0, 0],
      strength: 1,
      distanceThreshold: 0.2,
    });

    const distance = Math.sqrt(
      (result.data[0] - 0.2) ** 2 + (result.data[1] - 0.4) ** 2 + (result.data[2] - 0.8) ** 2,
    );
    expect(distance).toBeLessThan(0.01);
  });

  it("uses default strength and distance threshold when not specified", () => {
    const foreground = createForeground(1, 1, [0.95, 0.95, 0.95]);
    const alpha = createAlpha(1, 1, 0.5);
    const result = decontaminateForeground(foreground, alpha, {
      background: [1, 1, 1],
    });

    expect(result.data[0]).toBeLessThan(0.95);
    expect(result.data[0]).toBeGreaterThan(0);
  });

  it("does not mutate the input buffers", () => {
    const foreground = createForeground(2, 2, [0.9, 0.9, 0.9]);
    const alpha = createAlpha(2, 2, 0.5);
    const foregroundCopy = new Float32Array(foreground.data);
    const alphaCopy = new Float32Array(alpha.data);

    decontaminateForeground(foreground, alpha, { background: [1, 1, 1] });

    expect(foreground.data).toEqual(foregroundCopy);
    expect(alpha.data).toEqual(alphaCopy);
  });

  it("throws when foreground format is not linear-rgb", () => {
    const foreground = {
      width: 4,
      height: 4,
      channels: 3,
      format: "invalid" as const,
      data: new Float32Array(48),
    };
    const alpha = createAlpha(4, 4, 0.5);

    expect(() => decontaminateForeground(foreground, alpha, { background: [1, 1, 1] })).toThrow(
      'Foreground image must have format "linear-rgb"',
    );
  });

  it("throws when alpha format is not alpha", () => {
    const foreground = createForeground(4, 4, [0.5, 0.5, 0.5]);
    const alpha = {
      width: 4,
      height: 4,
      channels: 1,
      format: "invalid" as const,
      data: new Float32Array(16),
    };

    expect(() => decontaminateForeground(foreground, alpha, { background: [1, 1, 1] })).toThrow(
      'Alpha channel must have format "alpha"',
    );
  });

  it("throws when dimensions mismatch", () => {
    const foreground = createForeground(4, 4, [0.5, 0.5, 0.5]);
    const alpha = createAlpha(2, 2, 0.5);

    expect(() => decontaminateForeground(foreground, alpha, { background: [1, 1, 1] })).toThrow(
      "Foreground image dimensions must match alpha channel dimensions",
    );
  });

  it("throws when strength is out of range", () => {
    const foreground = createForeground(2, 2, [0.5, 0.5, 0.5]);
    const alpha = createAlpha(2, 2, 0.5);

    expect(() =>
      decontaminateForeground(foreground, alpha, { background: [1, 1, 1], strength: 1.5 }),
    ).toThrow("strength must be in [0, 1]");
  });

  it("throws when distance threshold is not positive", () => {
    const foreground = createForeground(2, 2, [0.5, 0.5, 0.5]);
    const alpha = createAlpha(2, 2, 0.5);

    expect(() =>
      decontaminateForeground(foreground, alpha, { background: [1, 1, 1], distanceThreshold: 0 }),
    ).toThrow("distanceThreshold must be a positive finite number");
  });

  it("throws when background color is out of range", () => {
    const foreground = createForeground(2, 2, [0.5, 0.5, 0.5]);
    const alpha = createAlpha(2, 2, 0.5);

    expect(() => decontaminateForeground(foreground, alpha, { background: [1.5, 0, 0] })).toThrow(
      "background color value at index 0 must be in [0, 1]",
    );
  });

  it("exports default constants", () => {
    expect(DEFAULT_DECONTAMINATION_STRENGTH).toBe(0.5);
    expect(DEFAULT_DECONTAMINATION_DISTANCE_THRESHOLD).toBe(0.2);
  });
});

describe("color decontamination regression fixtures", () => {
  const BACKGROUND: readonly [number, number, number] = [1, 1, 1];
  const FOREGROUND: readonly [number, number, number] = [0.2, 0.4, 0.8];

  function createGradientAlpha(
    width: number,
    height: number,
    centerX: number,
    radius: number,
  ): AlphaChannelData {
    const data = new Float32Array(width * height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const dx = x - centerX;
        const dy = y - height / 2;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const alpha = Math.max(0, Math.min(1, 1 - distance / radius));
        data[y * width + x] = alpha;
      }
    }
    return { width, height, channels: 1, format: "alpha", data };
  }

  function createSpillForeground(
    width: number,
    height: number,
    alpha: AlphaChannelData,
  ): ForegroundImageData {
    const data = new Float32Array(width * height * 3);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const pixel = y * width + x;
        const a = alpha.data[pixel];
        const index = pixel * 3;
        // Composite foreground against background with anti-aliased edge.
        data[index] = a * FOREGROUND[0] + (1 - a) * BACKGROUND[0];
        data[index + 1] = a * FOREGROUND[1] + (1 - a) * BACKGROUND[1];
        data[index + 2] = a * FOREGROUND[2] + (1 - a) * BACKGROUND[2];
      }
    }
    return { width, height, channels: 3, format: "linear-rgb", data };
  }

  it("flat background: reduces white spill on a disk edge", () => {
    const width = 32;
    const height = 32;
    const alpha = createGradientAlpha(width, height, width / 2, 8);
    const foreground = createSpillForeground(width, height, alpha);

    const result = decontaminateForeground(foreground, alpha, {
      background: BACKGROUND,
      strength: 1,
      distanceThreshold: 0.5,
    });

    // A pixel inside the object should remain close to the foreground color.
    const interiorPixel = Math.floor(height / 2) * width + Math.floor(width / 2);
    expect(result.data[interiorPixel * 3 + 0]).toBeCloseTo(FOREGROUND[0], 1);
    expect(result.data[interiorPixel * 3 + 1]).toBeCloseTo(FOREGROUND[1], 1);
    expect(result.data[interiorPixel * 3 + 2]).toBeCloseTo(FOREGROUND[2], 1);

    // A semi-transparent edge pixel should be less white after decontamination.
    const edgePixel = Math.floor(height / 2) * width + Math.floor(width / 2 + 6);
    const before = foreground.data[edgePixel * 3 + 2];
    const after = result.data[edgePixel * 3 + 2];
    expect(after).toBeLessThan(before);
  });

  it("noisy background: reduces average spill without over-correcting", () => {
    const width = 16;
    const height = 16;
    const alpha = createGradientAlpha(width, height, width / 2, 5);

    const foreground = createSpillForeground(width, height, alpha);
    // Add small per-pixel noise to the background region.
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const pixel = y * width + x;
        const a = alpha.data[pixel];
        if (a < 0.5) {
          const index = pixel * 3;
          const noise = (Math.sin(x * 12.34 + y * 56.78) * 0.5 + 0.5) * 0.05;
          foreground.data[index] = Math.max(0, Math.min(1, foreground.data[index] + noise));
          foreground.data[index + 1] = Math.max(0, Math.min(1, foreground.data[index + 1] + noise));
          foreground.data[index + 2] = Math.max(0, Math.min(1, foreground.data[index + 2] + noise));
        }
      }
    }

    const result = decontaminateForeground(foreground, alpha, {
      background: BACKGROUND,
      strength: 0.8,
      distanceThreshold: 0.5,
    });

    // The foreground interior should remain largely unchanged.
    const interiorPixel = Math.floor(height / 2) * width + Math.floor(width / 2);
    expect(result.data[interiorPixel * 3 + 2]).toBeGreaterThan(FOREGROUND[2] - 0.15);
  });

  it("transparent edges: preserves full transparency and full opacity", () => {
    const width = 16;
    const height = 16;
    const alpha = createGradientAlpha(width, height, width / 2, 5);
    const foreground = createSpillForeground(width, height, alpha);

    const result = decontaminateForeground(foreground, alpha, {
      background: BACKGROUND,
      strength: 1,
      distanceThreshold: 0.5,
    });

    // Fully transparent corner should remain white (the background color).
    const transparentPixel = 0;
    expect(result.data[transparentPixel * 3 + 0]).toBeCloseTo(1, 6);
    expect(result.data[transparentPixel * 3 + 1]).toBeCloseTo(1, 6);
    expect(result.data[transparentPixel * 3 + 2]).toBeCloseTo(1, 6);

    // Fully opaque pixel should remain the foreground color.
    const opaquePixel = Math.floor(height / 2) * width + Math.floor(width / 2);
    expect(alpha.data[opaquePixel]).toBe(1);
    expect(result.data[opaquePixel * 3 + 0]).toBeCloseTo(FOREGROUND[0], 6);
    expect(result.data[opaquePixel * 3 + 1]).toBeCloseTo(FOREGROUND[1], 6);
    expect(result.data[opaquePixel * 3 + 2]).toBeCloseTo(FOREGROUND[2], 6);
  });

  it("glow or particle edges: soft falloff remains smooth", () => {
    const width = 16;
    const height = 16;
    const alpha = createGradientAlpha(width, height, width / 2, 6);
    const foreground = createSpillForeground(width, height, alpha);

    const result = decontaminateForeground(foreground, alpha, {
      background: BACKGROUND,
      strength: 0.6,
      distanceThreshold: 0.5,
    });

    // Check that a ring of edge pixels all remain in valid range.
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const pixel = y * width + x;
        const a = alpha.data[pixel];
        if (a > 0.05 && a < 0.95) {
          const index = pixel * 3;
          expect(result.data[index]).toBeGreaterThanOrEqual(0);
          expect(result.data[index]).toBeLessThanOrEqual(1);
          expect(result.data[index + 1]).toBeGreaterThanOrEqual(0);
          expect(result.data[index + 1]).toBeLessThanOrEqual(1);
          expect(result.data[index + 2]).toBeGreaterThanOrEqual(0);
          expect(result.data[index + 2]).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it("thin detail edges: does not sever a one-pixel line", () => {
    const width = 16;
    const height = 16;
    const alpha = new Float32Array(width * height).fill(0);
    const centerY = Math.floor(height / 2);
    for (let x = 4; x < 12; x += 1) {
      alpha[centerY * width + x] = 1;
      if (x > 4) alpha[(centerY - 1) * width + x] = 0.5;
      if (x < 11) alpha[(centerY + 1) * width + x] = 0.5;
    }

    const alphaChannel: AlphaChannelData = {
      width,
      height,
      channels: 1,
      format: "alpha",
      data: alpha,
    };
    const foreground = createSpillForeground(width, height, alphaChannel);

    const result = decontaminateForeground(foreground, alphaChannel, {
      background: BACKGROUND,
      strength: 0.8,
      distanceThreshold: 0.5,
    });

    // The center line should remain present.
    const linePixel = centerY * width + 8;
    expect(alphaChannel.data[linePixel]).toBe(1);
    expect(result.data[linePixel * 3 + 0]).toBeCloseTo(FOREGROUND[0], 6);
    expect(result.data[linePixel * 3 + 1]).toBeCloseTo(FOREGROUND[1], 6);
    expect(result.data[linePixel * 3 + 2]).toBeCloseTo(FOREGROUND[2], 6);
  });
});

export { createForeground, createAlpha };
