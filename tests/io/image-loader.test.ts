import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import sharp from "sharp";
import { loadImage, ImageLoadError } from "../../src/io/index.js";

describe("loadImage", () => {
  let tempDir: string;

  beforeAll(async () => {
    tempDir = await mkdir(join(tmpdir(), "alphaforge-io-test-"), {
      recursive: true,
    });
  });

  afterAll(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it("loads an RGBA PNG and normalizes it to RGBA8", async () => {
    const path = join(tempDir, "rgba.png");
    const width = 2;
    const height = 2;
    const pixels = Buffer.from([255, 0, 0, 255, 0, 255, 0, 128, 0, 0, 255, 64, 255, 255, 255, 0]);

    await sharp(pixels, { raw: { width, height, channels: 4 } })
      .png()
      .toFile(path);

    const image = await loadImage(path);

    expect(image.width).toBe(width);
    expect(image.height).toBe(height);
    expect(image.channels).toBe(4);
    expect(image.format).toBe("rgba8");
    expect(image.path).toBe(path);
    expect(image.data).toEqual(new Uint8Array(pixels));
  });

  it("adds an opaque alpha channel when loading an RGB PNG", async () => {
    const path = join(tempDir, "rgb.png");
    const width = 1;
    const height = 1;
    const pixels = Buffer.from([128, 64, 32]);

    await sharp(pixels, { raw: { width, height, channels: 3 } })
      .png()
      .toFile(path);

    const image = await loadImage(path);

    expect(image.width).toBe(width);
    expect(image.height).toBe(height);
    expect(image.channels).toBe(4);
    expect(image.format).toBe("rgba8");
    expect(image.data).toEqual(new Uint8Array([128, 64, 32, 255]));
  });

  it("throws ImageLoadError when the file does not exist", async () => {
    const path = join(tempDir, "missing.png");

    await expect(loadImage(path)).rejects.toThrow(ImageLoadError);
  });

  it("throws ImageLoadError when the file is not a valid image", async () => {
    const path = join(tempDir, "invalid.png");
    await writeFile(path, "not a valid image", "utf8");

    await expect(loadImage(path)).rejects.toThrow(ImageLoadError);
  });
});
