import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { reconstructAlpha, reconstructForeground } from "../../src/reconstruction/index.js";
import { cleanup } from "../../src/cleanup/index.js";
import { exportPng } from "../../src/export/index.js";
import { loadImage } from "../../src/io/index.js";
import { linearToSrgb } from "../../src/color/index.js";
import type { LinearImageData } from "../../src/color/index.js";
import {
  composeObservation,
  constantAlpha,
  constantForeground,
} from "../reconstruction/helpers.js";

const WHITE_BACKGROUND: readonly [number, number, number] = [1, 1, 1];
const BLACK_BACKGROUND: readonly [number, number, number] = [0, 0, 0];

describe("exportPng integration with reconstruction pipeline", () => {
  let tempDir: string;

  beforeAll(async () => {
    tempDir = await mkdir(join(tmpdir(), "alphaforge-export-integration-"), {
      recursive: true,
    });
  });

  afterAll(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it("exports a reconstructed foreground and alpha channel", async () => {
    const foregroundColor: readonly [number, number, number] = [0.4, 0.6, 0.8];
    const alphaValue = 0.5;
    const width = 4;
    const height = 4;

    const observation1 = composeObservation({
      width,
      height,
      foreground: constantForeground(foregroundColor),
      alpha: constantAlpha(alphaValue),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width,
      height,
      foreground: constantForeground(foregroundColor),
      alpha: constantAlpha(alphaValue),
      background: BLACK_BACKGROUND,
    });

    const alpha = reconstructAlpha({
      input1: { observation: observation1, background: WHITE_BACKGROUND },
      input2: { observation: observation2, background: BLACK_BACKGROUND },
    });
    const foreground = reconstructForeground({
      inputs: [
        { observation: observation1, background: WHITE_BACKGROUND },
        { observation: observation2, background: BLACK_BACKGROUND },
      ],
      alpha,
    });

    const path = join(tempDir, "reconstructed.png");
    const result = await exportPng({ foreground, alpha, path });

    expect(result.path).toBe(path);
    expect(result.bytes).toBeGreaterThan(0);

    const image = await loadImage(path);
    expect(image.width).toBe(width);
    expect(image.height).toBe(height);
    expect(image.channels).toBe(4);

    const linearImage: LinearImageData = {
      width: 1,
      height: 1,
      channels: 4,
      format: "linear-rgba8",
      data: new Float32Array([...foregroundColor, alphaValue]),
      path,
    };
    const expected = linearToSrgb(linearImage);

    expect(image.data[0]).toBe(expected.data[0]);
    expect(image.data[1]).toBe(expected.data[1]);
    expect(image.data[2]).toBe(expected.data[2]);
    expect(image.data[3]).toBe(128);
  });

  it("chains cleanup -> exportPng deterministically", async () => {
    const foregroundColor: readonly [number, number, number] = [0.3, 0.5, 0.7];
    const alphaValue = 0.8;
    const width = 3;
    const height = 3;

    const observation1 = composeObservation({
      width,
      height,
      foreground: constantForeground(foregroundColor),
      alpha: constantAlpha(alphaValue),
      background: WHITE_BACKGROUND,
    });
    const observation2 = composeObservation({
      width,
      height,
      foreground: constantForeground(foregroundColor),
      alpha: constantAlpha(alphaValue),
      background: BLACK_BACKGROUND,
    });

    const alpha = reconstructAlpha({
      input1: { observation: observation1, background: WHITE_BACKGROUND },
      input2: { observation: observation2, background: BLACK_BACKGROUND },
    });
    const foreground = reconstructForeground({
      inputs: [
        { observation: observation1, background: WHITE_BACKGROUND },
        { observation: observation2, background: BLACK_BACKGROUND },
      ],
      alpha,
    });
    const cleaned = cleanup({
      alpha,
      foreground,
      threshold: { alphaLow: 0.05, alphaHigh: 0.95 },
    });

    const path = join(tempDir, "cleaned.png");
    const result = await exportPng({
      foreground: cleaned.foreground!,
      alpha: cleaned.alpha,
      path,
    });

    expect(result.path).toBe(path);
    expect(result.bytes).toBeGreaterThan(0);

    const image = await loadImage(path);
    expect(image.width).toBe(width);
    expect(image.height).toBe(height);
    expect(image.channels).toBe(4);
  });
});
