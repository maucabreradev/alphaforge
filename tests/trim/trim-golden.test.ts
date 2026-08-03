import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { trimTransparentBorders } from "../../src/trim/index.js";
import { exportPng } from "../../src/export/index.js";
import { loadImage } from "../../src/io/index.js";
import { createAlphaChannelData, createForegroundImageData } from "../cleanup/helpers.js";

describe("trimTransparentBorders golden regression", () => {
  let tempDir: string;

  beforeAll(async () => {
    tempDir = await mkdir(join(tmpdir(), "alphaforge-trim-golden-"), {
      recursive: true,
    });
  });

  afterAll(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it("removes transparent margins around a centered colored object", async () => {
    const width = 12;
    const height = 10;
    const alphaData = new Float32Array(width * height).fill(0);
    const foregroundData = new Float32Array(width * height * 3).fill(0);

    const objectX = 3;
    const objectY = 2;
    const objectWidth = 4;
    const objectHeight = 5;

    for (let row = 0; row < objectHeight; row++) {
      for (let col = 0; col < objectWidth; col++) {
        const pixel = (objectY + row) * width + (objectX + col);
        alphaData[pixel] = 1;
        foregroundData[pixel * 3] = 0.75;
        foregroundData[pixel * 3 + 1] = 0.25;
        foregroundData[pixel * 3 + 2] = 0.5;
      }
    }

    const alpha = createAlphaChannelData({ width, height, data: alphaData });
    const foreground = createForegroundImageData({
      width,
      height,
      data: foregroundData,
    });

    const trimmed = trimTransparentBorders({ alpha, foreground });

    expect(trimmed.crop).toEqual({
      x: objectX,
      y: objectY,
      width: objectWidth,
      height: objectHeight,
    });
    expect(trimmed.alpha.width).toBe(objectWidth);
    expect(trimmed.alpha.height).toBe(objectHeight);
    expect(trimmed.foreground.width).toBe(objectWidth);
    expect(trimmed.foreground.height).toBe(objectHeight);
    expect(trimmed.alpha.data).toEqual(new Float32Array(objectWidth * objectHeight).fill(1));
    expect(trimmed.foreground.data).toEqual(
      new Float32Array(objectWidth * objectHeight * 3).fill(0).map((_, index) => {
        const channel = index % 3;
        if (channel === 0) return 0.75;
        if (channel === 1) return 0.25;
        return 0.5;
      }),
    );
  });

  it("preserves anti-aliased semi-transparent edges in the regression output", async () => {
    const width = 8;
    const height = 8;
    const alphaData = new Float32Array(width * height).fill(0);
    const foregroundData = new Float32Array(width * height * 3).fill(0);

    const objectX = 2;
    const objectY = 2;
    const objectWidth = 3;
    const objectHeight = 3;

    for (let row = 0; row < objectHeight; row++) {
      for (let col = 0; col < objectWidth; col++) {
        const pixel = (objectY + row) * width + (objectX + col);
        const edge = row === 0 || row === objectHeight - 1 || col === 0 || col === objectWidth - 1;
        alphaData[pixel] = edge ? 0.25 : 1;
        foregroundData[pixel * 3] = 1;
        foregroundData[pixel * 3 + 1] = 0.5;
        foregroundData[pixel * 3 + 2] = 0;
      }
    }

    const alpha = createAlphaChannelData({ width, height, data: alphaData });
    const foreground = createForegroundImageData({
      width,
      height,
      data: foregroundData,
    });

    const trimmed = trimTransparentBorders({ alpha, foreground });

    expect(trimmed.crop).toEqual({
      x: objectX,
      y: objectY,
      width: objectWidth,
      height: objectHeight,
    });

    const path = join(tempDir, "antialiased.png");
    await exportPng({
      alpha: trimmed.alpha,
      foreground: trimmed.foreground,
      path,
    });
    const loaded = await loadImage(path);

    expect(loaded.width).toBe(objectWidth);
    expect(loaded.height).toBe(objectHeight);
    expect(loaded.channels).toBe(4);

    const centerPixel = 4;
    const edgePixel = 0;
    const centerAlpha = loaded.data[centerPixel * 4 + 3];
    const edgeAlpha = loaded.data[edgePixel * 4 + 3];
    expect(centerAlpha).toBe(255);
    expect(edgeAlpha).toBe(64);
  });

  it("reduces dimensions exactly for a 2048-like object with small margins", () => {
    const width = 64;
    const height = 64;
    const alphaData = new Float32Array(width * height).fill(0);
    const foregroundData = new Float32Array(width * height * 3).fill(0);

    const objectX = 16;
    const objectY = 8;
    const objectWidth = 32;
    const objectHeight = 48;

    for (let row = 0; row < objectHeight; row++) {
      for (let col = 0; col < objectWidth; col++) {
        const pixel = (objectY + row) * width + (objectX + col);
        alphaData[pixel] = 1;
        foregroundData[pixel * 3] = 0.1;
        foregroundData[pixel * 3 + 1] = 0.2;
        foregroundData[pixel * 3 + 2] = 0.3;
      }
    }

    const alpha = createAlphaChannelData({ width, height, data: alphaData });
    const foreground = createForegroundImageData({
      width,
      height,
      data: foregroundData,
    });

    const trimmed = trimTransparentBorders({ alpha, foreground });

    expect(trimmed.crop).toEqual({
      x: objectX,
      y: objectY,
      width: objectWidth,
      height: objectHeight,
    });
    expect(trimmed.alpha.width).toBe(objectWidth);
    expect(trimmed.alpha.height).toBe(objectHeight);
    expect(trimmed.foreground.width).toBe(objectWidth);
    expect(trimmed.foreground.height).toBe(objectHeight);
  });

  it("never loses visible pixels when the object is at an arbitrary location", () => {
    const width = 16;
    const height = 16;
    const alphaData = new Float32Array(width * height).fill(0);
    const foregroundData = new Float32Array(width * height * 3).fill(0);

    const visiblePixels = [
      { x: 1, y: 1 },
      { x: 5, y: 2 },
      { x: 14, y: 14 },
    ];

    for (const { x, y } of visiblePixels) {
      const pixel = y * width + x;
      alphaData[pixel] = 1;
      foregroundData[pixel * 3] = 0.9;
      foregroundData[pixel * 3 + 1] = 0.8;
      foregroundData[pixel * 3 + 2] = 0.7;
    }

    const alpha = createAlphaChannelData({ width, height, data: alphaData });
    const foreground = createForegroundImageData({
      width,
      height,
      data: foregroundData,
    });

    const trimmed = trimTransparentBorders({ alpha, foreground });

    expect(trimmed.crop).toEqual({ x: 1, y: 1, width: 14, height: 14 });
    for (const { x, y } of visiblePixels) {
      const localX = x - trimmed.crop.x;
      const localY = y - trimmed.crop.y;
      const pixel = localY * trimmed.alpha.width + localX;
      const originalPixel = y * width + x;
      expect(trimmed.alpha.data[pixel]).toBe(alphaData[originalPixel]);
      expect(trimmed.foreground.data[pixel * 3]).toBe(foregroundData[originalPixel * 3]);
      expect(trimmed.foreground.data[pixel * 3 + 1]).toBe(foregroundData[originalPixel * 3 + 1]);
      expect(trimmed.foreground.data[pixel * 3 + 2]).toBe(foregroundData[originalPixel * 3 + 2]);
    }
  });
});
