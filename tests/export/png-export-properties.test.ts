import { describe, expect, it, beforeAll, afterAll } from "vitest";
import * as fc from "fast-check";
import { mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { exportPng } from "../../src/export/index.js";
import { loadImage } from "../../src/io/index.js";
import { createAlphaChannelData, createForegroundImageData } from "../cleanup/helpers.js";

describe("exportPng property-based invariants", () => {
  let tempDir: string;

  beforeAll(async () => {
    tempDir = await mkdir(join(tmpdir(), "alphaforge-export-properties-"), {
      recursive: true,
    });
  });

  afterAll(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  function dimensionsArbitrary() {
    return fc
      .integer({ min: 1, max: 4 })
      .chain((width) => fc.integer({ min: 1, max: 4 }).map((height) => ({ width, height })));
  }

  it("determinism: identical inputs produce equivalent outputs", async () => {
    await fc.assert(
      fc.asyncProperty(
        dimensionsArbitrary().chain(({ width, height }) => {
          const pixelCount = width * height;
          return fc
            .tuple(
              fc.array(fc.float({ min: 0, max: 1, noNaN: true }), {
                minLength: pixelCount * 3,
                maxLength: pixelCount * 3,
              }),
              fc.array(fc.float({ min: 0, max: 1, noNaN: true }), {
                minLength: pixelCount,
                maxLength: pixelCount,
              }),
            )
            .map(([foregroundValues, alphaValues]) => ({
              width,
              height,
              foreground: createForegroundImageData({
                width,
                height,
                data: new Float32Array(foregroundValues),
              }),
              alpha: createAlphaChannelData({
                width,
                height,
                data: new Float32Array(alphaValues),
              }),
            }));
        }),
        async ({ width, height, foreground, alpha }) => {
          const pathA = join(tempDir, `${randomUUID()}.png`);
          const pathB = join(tempDir, `${randomUUID()}.png`);
          await exportPng({ foreground, alpha, path: pathA });
          await exportPng({ foreground, alpha, path: pathB });
          const imageA = await loadImage(pathA);
          const imageB = await loadImage(pathB);
          expect(imageA.width).toBe(width);
          expect(imageA.height).toBe(height);
          expect(imageA.data).toEqual(imageB.data);
        },
      ),
    );
  });

  it("does not mutate the input buffers", async () => {
    await fc.assert(
      fc.asyncProperty(
        dimensionsArbitrary().chain(({ width, height }) => {
          const pixelCount = width * height;
          return fc
            .tuple(
              fc.array(fc.float({ min: 0, max: 1, noNaN: true }), {
                minLength: pixelCount * 3,
                maxLength: pixelCount * 3,
              }),
              fc.array(fc.float({ min: 0, max: 1, noNaN: true }), {
                minLength: pixelCount,
                maxLength: pixelCount,
              }),
            )
            .map(([foregroundValues, alphaValues]) => ({
              foreground: createForegroundImageData({
                width,
                height,
                data: new Float32Array(foregroundValues),
              }),
              alpha: createAlphaChannelData({
                width,
                height,
                data: new Float32Array(alphaValues),
              }),
            }));
        }),
        async ({ foreground, alpha }) => {
          const path = join(tempDir, `${randomUUID()}.png`);
          const originalForeground = new Float32Array(foreground.data);
          const originalAlpha = new Float32Array(alpha.data);
          await exportPng({ foreground, alpha, path });
          expect(foreground.data).toEqual(originalForeground);
          expect(alpha.data).toEqual(originalAlpha);
        },
      ),
    );
  });

  it("preserves output dimensions", async () => {
    await fc.assert(
      fc.asyncProperty(
        dimensionsArbitrary().chain(({ width, height }) => {
          const pixelCount = width * height;
          return fc
            .tuple(
              fc.array(fc.float({ min: 0, max: 1, noNaN: true }), {
                minLength: pixelCount * 3,
                maxLength: pixelCount * 3,
              }),
              fc.array(fc.float({ min: 0, max: 1, noNaN: true }), {
                minLength: pixelCount,
                maxLength: pixelCount,
              }),
            )
            .map(([foregroundValues, alphaValues]) => ({
              width,
              height,
              foreground: createForegroundImageData({
                width,
                height,
                data: new Float32Array(foregroundValues),
              }),
              alpha: createAlphaChannelData({
                width,
                height,
                data: new Float32Array(alphaValues),
              }),
            }));
        }),
        async ({ width, height, foreground, alpha }) => {
          const path = join(tempDir, `${randomUUID()}.png`);
          await exportPng({ foreground, alpha, path });
          const image = await loadImage(path);
          expect(image.width).toBe(width);
          expect(image.height).toBe(height);
        },
      ),
    );
  });

  it("produces valid RGBA8 pixel values for valid inputs", async () => {
    await fc.assert(
      fc.asyncProperty(
        dimensionsArbitrary().chain(({ width, height }) => {
          const pixelCount = width * height;
          return fc
            .tuple(
              fc.array(fc.float({ min: 0, max: 1, noNaN: true }), {
                minLength: pixelCount * 3,
                maxLength: pixelCount * 3,
              }),
              fc.array(fc.float({ min: 0, max: 1, noNaN: true }), {
                minLength: pixelCount,
                maxLength: pixelCount,
              }),
            )
            .map(([foregroundValues, alphaValues]) => ({
              foreground: createForegroundImageData({
                width,
                height,
                data: new Float32Array(foregroundValues),
              }),
              alpha: createAlphaChannelData({
                width,
                height,
                data: new Float32Array(alphaValues),
              }),
            }));
        }),
        async ({ foreground, alpha }) => {
          const path = join(tempDir, `${randomUUID()}.png`);
          await exportPng({ foreground, alpha, path });
          const image = await loadImage(path);
          for (const value of image.data) {
            expect(Number.isFinite(value)).toBe(true);
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(255);
          }
        },
      ),
    );
  });

  it("does not propagate NaN or Infinity from valid inputs", async () => {
    await fc.assert(
      fc.asyncProperty(
        dimensionsArbitrary().chain(({ width, height }) => {
          const pixelCount = width * height;
          return fc
            .tuple(
              fc.array(fc.float({ min: 0, max: 1, noNaN: true }), {
                minLength: pixelCount * 3,
                maxLength: pixelCount * 3,
              }),
              fc.array(fc.float({ min: 0, max: 1, noNaN: true }), {
                minLength: pixelCount,
                maxLength: pixelCount,
              }),
            )
            .map(([foregroundValues, alphaValues]) => ({
              foreground: createForegroundImageData({
                width,
                height,
                data: new Float32Array(foregroundValues),
              }),
              alpha: createAlphaChannelData({
                width,
                height,
                data: new Float32Array(alphaValues),
              }),
            }));
        }),
        async ({ foreground, alpha }) => {
          const path = join(tempDir, `${randomUUID()}.png`);
          await exportPng({ foreground, alpha, path });
          const image = await loadImage(path);
          for (const value of image.data) {
            expect(Number.isNaN(value)).toBe(false);
            expect(Number.isFinite(value)).toBe(true);
          }
        },
      ),
    );
  });
});
