import { describe, expect, it } from "vitest";
import { linearToSrgbChannel, srgbToLinearChannel } from "../../src/color/srgb.js";

const FLOAT_TOLERANCE = 1e-6;

describe("srgbToLinearChannel", () => {
  it("converts pure black to 0", () => {
    expect(srgbToLinearChannel(0)).toBe(0);
  });

  it("converts pure white to 1", () => {
    expect(srgbToLinearChannel(1)).toBe(1);
  });

  it("converts middle gray", () => {
    expect(srgbToLinearChannel(128 / 255)).toBeCloseTo(0.21586, 5);
  });

  it("converts red", () => {
    expect(srgbToLinearChannel(1)).toBe(1);
  });

  it("converts green", () => {
    expect(srgbToLinearChannel(1)).toBe(1);
  });

  it("converts blue", () => {
    expect(srgbToLinearChannel(1)).toBe(1);
  });

  it("uses the linear segment below the threshold", () => {
    expect(srgbToLinearChannel(0.04045)).toBeCloseTo(0.0031308, 7);
  });

  it("uses the gamma segment above the threshold", () => {
    expect(srgbToLinearChannel(0.04046)).toBeGreaterThan(srgbToLinearChannel(0.04045));
  });
});

describe("linearToSrgbChannel", () => {
  it("converts pure black to 0", () => {
    expect(linearToSrgbChannel(0)).toBe(0);
  });

  it("converts pure white to 1", () => {
    expect(linearToSrgbChannel(1)).toBeCloseTo(1, 10);
  });

  it("converts middle gray", () => {
    expect(linearToSrgbChannel(0.21586)).toBeCloseTo(128 / 255, 5);
  });

  it("uses the linear segment below the threshold", () => {
    expect(linearToSrgbChannel(0.0031308)).toBeCloseTo(0.04045, 5);
  });

  it("uses the gamma segment above the threshold", () => {
    expect(linearToSrgbChannel(0.0031309)).toBeGreaterThan(linearToSrgbChannel(0.0031308));
  });
});

describe("sRGB round-trip", () => {
  it("recovers every 8-bit value exactly", () => {
    for (let value = 0; value <= 255; value++) {
      const normalized = value / 255;
      const linear = srgbToLinearChannel(normalized);
      const recovered = linearToSrgbChannel(linear);
      const recoveredUint8 = Math.round(recovered * 255);

      expect(recoveredUint8).toBe(value);
      expect(Math.abs(recovered - normalized)).toBeLessThan(FLOAT_TOLERANCE);
    }
  });

  it("recovers several random colors within tolerance", () => {
    const randomValues = [0.1, 0.25, 0.5, 0.75, 0.9, 0.123456, 0.987654];

    for (const value of randomValues) {
      const linear = srgbToLinearChannel(value);
      const recovered = linearToSrgbChannel(linear);

      expect(Math.abs(recovered - value)).toBeLessThan(FLOAT_TOLERANCE);
    }
  });
});
