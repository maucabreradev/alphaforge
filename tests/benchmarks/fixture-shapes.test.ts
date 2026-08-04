import { describe, expect, it } from "vitest";

const SHAPES_URL = new URL("../../benchmarks/fixtures/generators/shapes.mjs", import.meta.url).href;

const {
  buildAlphaShape,
  buildDisc,
  buildHairLines,
  buildJaggedSilhouette,
  buildLinearGradient,
  buildNoisyDisc,
  buildPolygon,
  buildRadialGlow,
  buildRectangle,
  buildRing,
  clamp,
  seededHash,
  smoothstep,
} = await import(SHAPES_URL);

const WIDTH = 16;
const HEIGHT = 16;

describe("shape math helpers", () => {
  it("clamps values into the target range", () => {
    expect(clamp(0.5, 0, 1)).toBe(0.5);
    expect(clamp(-1, 0, 1)).toBe(0);
    expect(clamp(2, 0, 1)).toBe(1);
  });

  it("computes smoothstep at known positions", () => {
    expect(smoothstep(0, 1, 0)).toBe(0);
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
    expect(smoothstep(0, 1, 1)).toBe(1);
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 2)).toBe(1);
  });

  it("treats degenerate smoothstep edges as a hard step", () => {
    expect(smoothstep(4, 4, 3)).toBe(0);
    expect(smoothstep(4, 4, 4)).toBe(0);
    expect(smoothstep(4, 4, 5)).toBe(1);
  });

  it("produces deterministic hash values in [0, 1)", () => {
    for (const [x, y, seed] of [
      [0, 0, 0],
      [5, 9, 11],
      [255, 255, 999],
    ] as const) {
      const first = seededHash(x, y, seed);
      const second = seededHash(x, y, seed);
      expect(second).toBe(first);
      expect(first).toBeGreaterThanOrEqual(0);
      expect(first).toBeLessThan(1);
    }
  });
});

describe("shape builders", () => {
  it("returns Float32Arrays of width * height values", () => {
    const builders = [
      () =>
        buildDisc({ center: [8, 8], innerRadius: 4, outerRadius: 6, opacity: 1 }, WIDTH, HEIGHT),
      () => buildRectangle({ x0: 2, y0: 2, x1: 14, y1: 14, feather: 1, opacity: 1 }, WIDTH, HEIGHT),
      () =>
        buildPolygon(
          { center: [8, 8], sides: 4, innerRadius: 4, outerRadius: 6, rotationDeg: 0, opacity: 1 },
          WIDTH,
          HEIGHT,
        ),
      () =>
        buildJaggedSilhouette(
          { center: [8, 8], sides: 5, baseRadius: 6, jitter: 0.4, seed: 3, feather: 1, opacity: 1 },
          WIDTH,
          HEIGHT,
        ),
      () =>
        buildRing(
          { center: [8, 8], radius: 5, halfWidth: 1, feather: 0.5, opacity: 1 },
          WIDTH,
          HEIGHT,
        ),
      () =>
        buildHairLines({ segments: [[0, 8, 15, 8]], halfWidth: 0.6, opacity: 1 }, WIDTH, HEIGHT),
      () =>
        buildLinearGradient(
          { start: [0, 0], end: [15, 15], startAlpha: 0, endAlpha: 1 },
          WIDTH,
          HEIGHT,
        ),
      () =>
        buildRadialGlow(
          { center: [8, 8], innerRadius: 0, outerRadius: 6, startAlpha: 1, endAlpha: 0 },
          WIDTH,
          HEIGHT,
        ),
      () =>
        buildNoisyDisc(
          {
            center: [8, 8],
            innerRadius: 4,
            outerRadius: 6,
            opacity: 1,
            amplitude: 0.1,
            seed: 7,
          },
          WIDTH,
          HEIGHT,
        ),
    ];

    for (const build of builders) {
      const alpha = build();
      expect(alpha).toBeInstanceOf(Float32Array);
      expect(alpha.length).toBe(WIDTH * HEIGHT);
      for (const value of alpha) {
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
  });

  it("builds a disc that is opaque at the center and transparent outside", () => {
    const alpha = buildDisc(
      { center: [8, 8], innerRadius: 4, outerRadius: 6, opacity: 1 },
      WIDTH,
      HEIGHT,
    );
    expect(alpha[8 * WIDTH + 8]).toBe(1);
    expect(alpha[0]).toBe(0);
  });

  it("builds a disc with a mid-feather alpha of 0.5", () => {
    const alpha = buildDisc(
      { center: [8, 8], innerRadius: 4, outerRadius: 6, opacity: 1 },
      WIDTH,
      HEIGHT,
    );
    // Pixel at distance 5 from the center: the midpoint of the feathered band.
    expect(alpha[3 * WIDTH + 8]).toBeCloseTo(0.5, 6);
  });

  it("scales the disc alpha by opacity", () => {
    const alpha = buildDisc(
      { center: [8, 8], innerRadius: 4, outerRadius: 6, opacity: 0.5 },
      WIDTH,
      HEIGHT,
    );
    expect(alpha[8 * WIDTH + 8]).toBeCloseTo(0.5, 6);
  });

  it("builds a rectangle that is opaque inside and transparent outside", () => {
    const alpha = buildRectangle(
      { x0: 2, y0: 2, x1: 14, y1: 14, feather: 0, opacity: 1 },
      WIDTH,
      HEIGHT,
    );
    expect(alpha[8 * WIDTH + 8]).toBe(1);
    expect(alpha[0]).toBe(0);
    expect(alpha[15 * WIDTH + 15]).toBe(0);
  });

  it("builds a polygon that is opaque at the center", () => {
    const alpha = buildPolygon(
      { center: [8, 8], sides: 5, innerRadius: 4, outerRadius: 6, rotationDeg: 0, opacity: 1 },
      WIDTH,
      HEIGHT,
    );
    expect(alpha[8 * WIDTH + 8]).toBe(1);
  });

  it("builds a polygon that is transparent beyond the circumradius", () => {
    const alpha = buildPolygon(
      { center: [8, 8], sides: 4, innerRadius: 5, outerRadius: 6, rotationDeg: 0, opacity: 1 },
      WIDTH,
      HEIGHT,
    );
    // At 9px along the +x axis the distance exceeds the square's circumradius.
    expect(alpha[8 * WIDTH + 17]).toBe(0);
  });

  it("builds a jagged silhouette that is opaque at the center and transparent outside", () => {
    const alpha = buildJaggedSilhouette(
      { center: [8, 8], sides: 5, baseRadius: 6, jitter: 0.4, seed: 3, feather: 1, opacity: 1 },
      WIDTH,
      HEIGHT,
    );
    expect(alpha[8 * WIDTH + 8]).toBe(1);
    expect(alpha[0]).toBe(0);
  });

  it("builds a ring that is opaque in the band and transparent outside it", () => {
    const alpha = buildRing(
      { center: [8, 8], radius: 5, halfWidth: 1, feather: 0.5, opacity: 1 },
      WIDTH,
      HEIGHT,
    );
    // Pixel at distance 5 (the band center).
    expect(alpha[3 * WIDTH + 8]).toBe(1);
    // Pixel at the center of the hole.
    expect(alpha[8 * WIDTH + 8]).toBe(0);
    // Pixel far outside the ring.
    expect(alpha[0]).toBe(0);
  });

  it("builds hair lines that are opaque on the segment and transparent far from it", () => {
    const alpha = buildHairLines(
      { segments: [[0, 8, 15, 8]], halfWidth: 0.6, opacity: 1 },
      WIDTH,
      HEIGHT,
    );
    expect(alpha[8 * WIDTH + 8]).toBe(1);
    expect(alpha[8 * WIDTH + 0]).toBe(1);
    expect(alpha[0 * WIDTH + 0]).toBe(0);
  });

  it("honors per-segment widths in hair lines", () => {
    const thin = buildHairLines(
      { segments: [[0, 2, 15, 2, 0.5]], halfWidth: 0.5, opacity: 1 },
      WIDTH,
      HEIGHT,
    );
    const wide = buildHairLines(
      { segments: [[0, 2, 15, 2, 2.0]], halfWidth: 0.5, opacity: 1 },
      WIDTH,
      HEIGHT,
    );
    // One pixel above the wide strand the alpha is still substantial.
    expect(wide[1 * WIDTH + 8]).toBeGreaterThan(thin[1 * WIDTH + 8]);
  });

  it("builds a linear gradient spanning the declared alpha range", () => {
    const alpha = buildLinearGradient(
      { start: [0, 0], end: [15, 15], startAlpha: 0.2, endAlpha: 0.8 },
      WIDTH,
      HEIGHT,
    );
    expect(alpha[0]).toBeCloseTo(0.2, 6);
    expect(alpha[15 * WIDTH + 15]).toBeCloseTo(0.8, 6);
  });

  it("builds a radial glow falling from the center alpha", () => {
    const alpha = buildRadialGlow(
      { center: [8, 8], innerRadius: 0, outerRadius: 6, startAlpha: 1, endAlpha: 0 },
      WIDTH,
      HEIGHT,
    );
    expect(alpha[8 * WIDTH + 8]).toBe(1);
    expect(alpha[0]).toBe(0);
  });

  it("applies deterministic seeded noise to a disc", () => {
    const clean = buildDisc(
      { center: [8, 8], innerRadius: 4, outerRadius: 6, opacity: 1 },
      WIDTH,
      HEIGHT,
    );
    const noisy = buildNoisyDisc(
      { center: [8, 8], innerRadius: 4, outerRadius: 6, opacity: 1, amplitude: 0.2, seed: 7 },
      WIDTH,
      HEIGHT,
    );
    const cleanNoise = buildNoisyDisc(
      { center: [8, 8], innerRadius: 4, outerRadius: 6, opacity: 1, amplitude: 0, seed: 7 },
      WIDTH,
      HEIGHT,
    );

    expect(noisy).not.toEqual(clean);
    expect(cleanNoise).toEqual(clean);
    for (const value of noisy) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });

  it("dispatches known shape types through buildAlphaShape", () => {
    const disc = buildDisc(
      { center: [8, 8], innerRadius: 4, outerRadius: 6, opacity: 1 },
      WIDTH,
      HEIGHT,
    );
    const dispatched = buildAlphaShape(
      { type: "disc", center: [8, 8], innerRadius: 4, outerRadius: 6, opacity: 1 },
      WIDTH,
      HEIGHT,
    );
    expect(dispatched).toEqual(disc);
  });

  it("rejects an unknown shape type in buildAlphaShape", () => {
    expect(() => buildAlphaShape({ type: "blob" }, WIDTH, HEIGHT)).toThrow(TypeError);
  });

  it("rejects malformed builder parameters explicitly", () => {
    expect(() =>
      buildDisc({ center: [8], innerRadius: 4, outerRadius: 6, opacity: 1 }, WIDTH, HEIGHT),
    ).toThrow(TypeError);
    expect(() =>
      buildRectangle({ x0: 0, y0: 0, x1: 4, y1: 4, feather: "wide", opacity: 1 }, WIDTH, HEIGHT),
    ).toThrow(TypeError);
    expect(() =>
      buildHairLines({ segments: [], halfWidth: 0.6, opacity: 1 }, WIDTH, HEIGHT),
    ).toThrow(TypeError);
  });
});

describe("shape determinism and immutability", () => {
  it("produces identical output for identical parameters", () => {
    const params = { center: [8, 8], innerRadius: 4, outerRadius: 6, opacity: 0.9 };
    expect(buildDisc(params, WIDTH, HEIGHT)).toEqual(buildDisc(params, WIDTH, HEIGHT));
  });

  it("does not mutate the parameter objects", () => {
    const params = { center: [8, 8], innerRadius: 4, outerRadius: 6, opacity: 0.9 };
    const snapshot = structuredClone(params);
    buildDisc(params, WIDTH, HEIGHT);
    expect(params).toEqual(snapshot);
  });
});
