import { describe, expect, it } from "vitest";
import {
  applyMorphologicalClosing,
  applyMorphologicalOpening,
} from "../../src/cleanup/morphology.js";
import { CleanupError } from "../../src/cleanup/cleanup-errors.js";
import { createAlphaChannelData } from "./helpers.js";

describe("applyMorphologicalOpening", () => {
  it("removes small protrusions with a square structuring element", () => {
    // 5x1 image: a single pixel protrusion
    // 0 1 0 0 0
    const data = new Float32Array([0, 1, 0, 0, 0]);
    const alpha = createAlphaChannelData({ width: 5, height: 1, data });

    const result = applyMorphologicalOpening(alpha, { shape: "square", radius: 1 });

    // Opening with radius 1 should remove the single-pixel protrusion
    expect(result.data).toEqual(new Float32Array([0, 0, 0, 0, 0]));
  });

  it("does not affect large uniform regions", () => {
    const data = new Float32Array([1, 1, 1, 1, 1]);
    const alpha = createAlphaChannelData({ width: 5, height: 1, data });

    const result = applyMorphologicalOpening(alpha, { shape: "square", radius: 1 });

    expect(result.data).toEqual(new Float32Array([1, 1, 1, 1, 1]));
  });

  it("does not mutate the input alpha buffer", () => {
    const data = new Float32Array([0, 1, 1, 1, 0]);
    const alpha = createAlphaChannelData({ width: 5, height: 1, data });
    const original = new Float32Array(alpha.data);

    applyMorphologicalOpening(alpha, { shape: "square", radius: 1 });

    expect(alpha.data).toEqual(original);
  });

  it("returns a new AlphaChannelData with the same dimensions", () => {
    const data = new Float32Array([0, 1, 1, 1, 0]);
    const alpha = createAlphaChannelData({ width: 5, height: 1, data });

    const result = applyMorphologicalOpening(alpha, { shape: "square", radius: 1 });

    expect(result.width).toBe(5);
    expect(result.height).toBe(1);
    expect(result.channels).toBe(1);
    expect(result.format).toBe("alpha");
    expect(result.data).toBeInstanceOf(Float32Array);
  });

  it("produces deterministic output for disk and cross shapes", () => {
    const data = new Float32Array([0, 1, 0, 0, 0]);
    const alpha = createAlphaChannelData({ width: 5, height: 1, data });

    const diskResult = applyMorphologicalOpening(alpha, { shape: "disk", radius: 1 });
    const crossResult = applyMorphologicalOpening(alpha, { shape: "cross", radius: 1 });

    expect(diskResult.data).toEqual(crossResult.data);
    expect(diskResult.data).toEqual(new Float32Array([0, 0, 0, 0, 0]));
  });
});

describe("applyMorphologicalClosing", () => {
  it("fills small holes with a square structuring element", () => {
    // 5x1 image: a small hole inside a large region
    // 1 1 0 1 1
    const data = new Float32Array([1, 1, 0, 1, 1]);
    const alpha = createAlphaChannelData({ width: 5, height: 1, data });

    const result = applyMorphologicalClosing(alpha, { shape: "square", radius: 1 });

    expect(result.data).toEqual(new Float32Array([1, 1, 1, 1, 1]));
  });

  it("does not affect large uniform regions", () => {
    const data = new Float32Array([0, 0, 0, 0, 0]);
    const alpha = createAlphaChannelData({ width: 5, height: 1, data });

    const result = applyMorphologicalClosing(alpha, { shape: "square", radius: 1 });

    expect(result.data).toEqual(new Float32Array([0, 0, 0, 0, 0]));
  });

  it("does not mutate the input alpha buffer", () => {
    const data = new Float32Array([1, 1, 0, 1, 1]);
    const alpha = createAlphaChannelData({ width: 5, height: 1, data });
    const original = new Float32Array(alpha.data);

    applyMorphologicalClosing(alpha, { shape: "square", radius: 1 });

    expect(alpha.data).toEqual(original);
  });

  it("returns a new AlphaChannelData with the same dimensions", () => {
    const data = new Float32Array([1, 1, 0, 1, 1]);
    const alpha = createAlphaChannelData({ width: 5, height: 1, data });

    const result = applyMorphologicalClosing(alpha, { shape: "square", radius: 1 });

    expect(result.width).toBe(5);
    expect(result.height).toBe(1);
    expect(result.channels).toBe(1);
    expect(result.format).toBe("alpha");
    expect(result.data).toBeInstanceOf(Float32Array);
  });
});

describe("morphological validation", () => {
  it("throws when radius is not a non-negative integer", () => {
    const alpha = createAlphaChannelData({ width: 1, height: 1 });

    expect(() => applyMorphologicalOpening(alpha, { shape: "square", radius: -1 })).toThrow(
      CleanupError,
    );
    expect(() => applyMorphologicalOpening(alpha, { shape: "square", radius: 1.5 })).toThrow(
      CleanupError,
    );
  });

  it("throws when shape is not supported", () => {
    const alpha = createAlphaChannelData({ width: 1, height: 1 });

    expect(() =>
      applyMorphologicalOpening(alpha, { shape: "triangle" as "square", radius: 1 }),
    ).toThrow(CleanupError);
  });

  it("throws when alpha channel is invalid", () => {
    const alpha = createAlphaChannelData({ width: 1, height: 1 });
    alpha.data = new Float32Array(2);

    expect(() => applyMorphologicalOpening(alpha, { shape: "square", radius: 1 })).toThrow(
      CleanupError,
    );
  });
});

describe("morphological edge handling", () => {
  it("only considers pixels within image bounds", () => {
    // Single pixel at the corner of a 3x3 image
    const data = new Float32Array(9).fill(0);
    data[0] = 1;
    const alpha = createAlphaChannelData({ width: 3, height: 3, data });

    const opened = applyMorphologicalOpening(alpha, { shape: "square", radius: 1 });

    // Opening with radius 1 at the corner should remove the single pixel
    expect(opened.data[0]).toBe(0);
  });
});
