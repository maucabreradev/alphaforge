import { mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import sharp from "sharp";
import { loadImage } from "../../src/io/index.js";
import { analyzeBackground } from "../../src/refinement/background-analysis.js";

describe("analyzeBackground integration", () => {
  let tempDir: string;

  beforeAll(async () => {
    tempDir = await mkdir(join(tmpdir(), "alphaforge-refinement-integration-"), {
      recursive: true,
    });
  });

  afterAll(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it("analyzes a real loaded PNG with a uniform background", async () => {
    const width = 16;
    const height = 16;
    const path = join(tempDir, "solid-white.png");
    const pixels = Buffer.alloc(width * height * 4, 255);

    await sharp(pixels, { raw: { width, height, channels: 4 } })
      .png()
      .toFile(path);

    const image = await loadImage(path);
    const result = analyzeBackground(image);

    expect(result.background[0]).toBeCloseTo(1, 10);
    expect(result.background[1]).toBeCloseTo(1, 10);
    expect(result.background[2]).toBeCloseTo(1, 10);
    expect(result.variance).toEqual([0, 0, 0]);
    expect(result.isReliable).toBe(true);
    expect(result.confidence).toBeCloseTo(1, 10);
  });

  it("analyzes a real loaded PNG with a gradient background", async () => {
    const width = 16;
    const height = 16;
    const path = join(tempDir, "gradient.png");
    const pixels = Buffer.alloc(width * height * 4);

    for (let y = 0; y < height; y += 1) {
      const value = Math.round((y / (height - 1)) * 255);
      for (let x = 0; x < width; x += 1) {
        const index = (y * width + x) * 4;
        pixels[index] = value;
        pixels[index + 1] = value;
        pixels[index + 2] = value;
        pixels[index + 3] = 255;
      }
    }

    await sharp(pixels, { raw: { width, height, channels: 4 } })
      .png()
      .toFile(path);

    const image = await loadImage(path);
    const result = analyzeBackground(image);

    expect(result.isReliable).toBe(false);
    expect(result.confidence).toBeLessThan(1);
  });
});
