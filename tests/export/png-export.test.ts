import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { exportPng, ExportError } from "../../src/export/index.js";
import { loadImage } from "../../src/io/index.js";
import { linearToSrgb } from "../../src/color/index.js";
import type { LinearImageData } from "../../src/color/index.js";
import { createAlphaChannelData, createForegroundImageData } from "../cleanup/helpers.js";

describe("exportPng", () => {
  let tempDir: string;

  beforeAll(async () => {
    tempDir = await mkdir(join(tmpdir(), "alphaforge-export-test-"), {
      recursive: true,
    });
  });

  afterAll(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it("creates a valid PNG file", async () => {
    const path = join(tempDir, "valid.png");
    const foreground = createForegroundImageData({
      width: 2,
      height: 2,
      data: new Float32Array([0.5, 0.5, 0.5, 0.25, 0.25, 0.25, 0.75, 0.75, 0.75, 1, 1, 1]),
    });
    const alpha = createAlphaChannelData({
      width: 2,
      height: 2,
      data: new Float32Array([0, 0.5, 0.25, 1]),
    });

    const result = await exportPng({ foreground, alpha, path });

    expect(result.path).toBe(path);
    expect(result.bytes).toBeGreaterThan(0);
    const image = await loadImage(path);
    expect(image.width).toBe(2);
    expect(image.height).toBe(2);
    expect(image.channels).toBe(4);
  });

  it("preserves image dimensions", async () => {
    const path = join(tempDir, "dimensions.png");
    const foreground = createForegroundImageData({ width: 3, height: 4 });
    const alpha = createAlphaChannelData({ width: 3, height: 4 });

    await exportPng({ foreground, alpha, path });
    const image = await loadImage(path);

    expect(image.width).toBe(3);
    expect(image.height).toBe(4);
  });

  it("preserves alpha values", async () => {
    const path = join(tempDir, "alpha.png");
    const alphaValues = new Float32Array([0, 64 / 255, 128 / 255, 1]);
    const foreground = createForegroundImageData({ width: 2, height: 2 });
    const alpha = createAlphaChannelData({
      width: 2,
      height: 2,
      data: alphaValues,
    });

    await exportPng({ foreground, alpha, path });
    const image = await loadImage(path);

    expect(image.data[3]).toBe(0);
    expect(image.data[7]).toBe(64);
    expect(image.data[11]).toBe(128);
    expect(image.data[15]).toBe(255);
  });

  it("converts linear RGB through the existing linearToSrgb logic", async () => {
    const path = join(tempDir, "color.png");
    const red = 0.4;
    const green = 0.6;
    const blue = 0.8;
    const foreground = createForegroundImageData({
      width: 1,
      height: 1,
      data: new Float32Array([red, green, blue]),
    });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([1]),
    });

    const linearImage: LinearImageData = {
      width: 1,
      height: 1,
      channels: 4,
      format: "linear-rgba8",
      data: new Float32Array([red, green, blue, 1]),
      path,
    };
    const expected = linearToSrgb(linearImage);

    await exportPng({ foreground, alpha, path });
    const image = await loadImage(path);

    expect(image.data[0]).toBe(expected.data[0]);
    expect(image.data[1]).toBe(expected.data[1]);
    expect(image.data[2]).toBe(expected.data[2]);
    expect(image.data[3]).toBe(255);
  });

  it("does not mutate the input buffers", async () => {
    const path = join(tempDir, "immutable.png");
    const foreground = createForegroundImageData({
      width: 2,
      height: 2,
      data: new Float32Array([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 0.95, 0.85]),
    });
    const alpha = createAlphaChannelData({
      width: 2,
      height: 2,
      data: new Float32Array([0.1, 0.5, 0.9, 0.0]),
    });
    const originalForeground = new Float32Array(foreground.data);
    const originalAlpha = new Float32Array(alpha.data);

    await exportPng({ foreground, alpha, path });

    expect(foreground.data).toEqual(originalForeground);
    expect(alpha.data).toEqual(originalAlpha);
  });

  it("throws when the foreground and alpha dimensions do not match", async () => {
    const foreground = createForegroundImageData({ width: 2, height: 2 });
    const alpha = createAlphaChannelData({ width: 3, height: 2 });

    await expect(
      exportPng({ foreground, alpha, path: join(tempDir, "mismatch.png") }),
    ).rejects.toThrow(ExportError);
  });

  it("throws when the foreground channel count is invalid", async () => {
    const foreground = {
      width: 1,
      height: 1,
      channels: 4,
      format: "linear-rgb" as const,
      data: new Float32Array([0, 0, 0, 0]),
    };
    const alpha = createAlphaChannelData({ width: 1, height: 1 });

    await expect(
      exportPng({ foreground, alpha, path: join(tempDir, "fg-channels.png") }),
    ).rejects.toThrow(ExportError);
  });

  it("throws when the alpha channel count is invalid", async () => {
    const foreground = createForegroundImageData({ width: 1, height: 1 });
    const alpha = {
      width: 1,
      height: 1,
      channels: 3,
      format: "alpha" as const,
      data: new Float32Array([0, 0, 0]),
    };

    await expect(
      exportPng({ foreground, alpha, path: join(tempDir, "alpha-channels.png") }),
    ).rejects.toThrow(ExportError);
  });

  it("throws when the foreground format is invalid", async () => {
    const foreground = {
      width: 1,
      height: 1,
      channels: 3,
      format: "linear-rgba8" as const,
      data: new Float32Array([0, 0, 0]),
    };
    const alpha = createAlphaChannelData({ width: 1, height: 1 });

    await expect(
      exportPng({ foreground, alpha, path: join(tempDir, "fg-format.png") }),
    ).rejects.toThrow(ExportError);
  });

  it("throws when the alpha format is invalid", async () => {
    const foreground = createForegroundImageData({ width: 1, height: 1 });
    const alpha = {
      width: 1,
      height: 1,
      channels: 1,
      format: "linear-rgb" as const,
      data: new Float32Array([0.5]),
    };

    await expect(
      exportPng({ foreground, alpha, path: join(tempDir, "alpha-format.png") }),
    ).rejects.toThrow(ExportError);
  });

  it("throws when the foreground contains NaN", async () => {
    const foreground = createForegroundImageData({
      width: 1,
      height: 1,
      data: new Float32Array([Number.NaN, 0, 0]),
    });
    const alpha = createAlphaChannelData({ width: 1, height: 1 });

    await expect(
      exportPng({ foreground, alpha, path: join(tempDir, "fg-nan.png") }),
    ).rejects.toThrow(ExportError);
  });

  it("throws when the foreground contains Infinity", async () => {
    const foreground = createForegroundImageData({
      width: 1,
      height: 1,
      data: new Float32Array([Number.POSITIVE_INFINITY, 0, 0]),
    });
    const alpha = createAlphaChannelData({ width: 1, height: 1 });

    await expect(
      exportPng({ foreground, alpha, path: join(tempDir, "fg-inf.png") }),
    ).rejects.toThrow(ExportError);
  });

  it("throws when the foreground contains values outside [0, 1]", async () => {
    const foreground = createForegroundImageData({
      width: 1,
      height: 1,
      data: new Float32Array([1.5, 0, 0]),
    });
    const alpha = createAlphaChannelData({ width: 1, height: 1 });

    await expect(
      exportPng({ foreground, alpha, path: join(tempDir, "fg-range.png") }),
    ).rejects.toThrow(ExportError);
  });

  it("throws when the alpha contains NaN", async () => {
    const foreground = createForegroundImageData({ width: 1, height: 1 });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([Number.NaN]),
    });

    await expect(
      exportPng({ foreground, alpha, path: join(tempDir, "alpha-nan.png") }),
    ).rejects.toThrow(ExportError);
  });

  it("throws when the alpha contains Infinity", async () => {
    const foreground = createForegroundImageData({ width: 1, height: 1 });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([Number.POSITIVE_INFINITY]),
    });

    await expect(
      exportPng({ foreground, alpha, path: join(tempDir, "alpha-inf.png") }),
    ).rejects.toThrow(ExportError);
  });

  it("throws when the alpha contains values outside [0, 1]", async () => {
    const foreground = createForegroundImageData({ width: 1, height: 1 });
    const alpha = createAlphaChannelData({
      width: 1,
      height: 1,
      data: new Float32Array([-0.1]),
    });

    await expect(
      exportPng({ foreground, alpha, path: join(tempDir, "alpha-range.png") }),
    ).rejects.toThrow(ExportError);
  });

  it("throws when the path is empty", async () => {
    const foreground = createForegroundImageData({ width: 1, height: 1 });
    const alpha = createAlphaChannelData({ width: 1, height: 1 });

    await expect(exportPng({ foreground, alpha, path: "" })).rejects.toThrow(ExportError);
  });

  it("throws when the path is not a string", async () => {
    const foreground = createForegroundImageData({ width: 1, height: 1 });
    const alpha = createAlphaChannelData({ width: 1, height: 1 });

    await expect(exportPng({ foreground, alpha, path: 123 as unknown as string })).rejects.toThrow(
      ExportError,
    );
  });
});
