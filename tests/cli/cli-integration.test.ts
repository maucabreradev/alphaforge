import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { composeObservation, constantForeground } from "../reconstruction/helpers.js";
import { writeRgbaPng } from "./png-encoder.js";

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const CLI_BIN = join(REPO_ROOT, "cli", "dist", "cli.js");
const DIST_INDEX = join(REPO_ROOT, "dist", "index.js");

interface RunResult {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

function runCli(args: readonly string[]): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

const WHITE_BACKGROUND: readonly [number, number, number] = [1, 1, 1];
const BLACK_BACKGROUND: readonly [number, number, number] = [0, 0, 0];

async function createObservationPng(
  path: string,
  background: readonly [number, number, number],
): Promise<void> {
  const width = 32;
  const height = 32;
  const cx = width / 2;
  const cy = height / 2;
  const radius = 10;

  const observation = composeObservation({
    width,
    height,
    foreground: constantForeground([0.4, 0.6, 0.8]),
    alpha: (pixel) => {
      const x = pixel % width;
      const y = Math.floor(pixel / width);
      const distance = Math.hypot(x - cx, y - cy);
      return distance <= radius ? 1 : 0;
    },
    background,
  });

  const rgba = new Uint8Array(width * height * 4);
  for (let pixel = 0; pixel < width * height; pixel++) {
    const offset = pixel * 4;
    rgba[offset] = Math.round(Math.max(0, Math.min(1, observation.data[offset])) * 255);
    rgba[offset + 1] = Math.round(Math.max(0, Math.min(1, observation.data[offset + 1])) * 255);
    rgba[offset + 2] = Math.round(Math.max(0, Math.min(1, observation.data[offset + 2])) * 255);
    rgba[offset + 3] = 255;
  }

  await writeRgbaPng(path, { width, height, data: rgba });
}

describe("alphaforge CLI integration", () => {
  let tempDir: string;
  let imageA: string;
  let imageB: string;

  beforeAll(async () => {
    expect(DIST_INDEX).toBeTruthy();
    expect(CLI_BIN).toBeTruthy();
    await access(DIST_INDEX);
    await access(CLI_BIN);

    tempDir = await mkdtemp(join(tmpdir(), "alphaforge-cli-"));
    imageA = join(tempDir, "observation-a.png");
    imageB = join(tempDir, "observation-b.png");
    await Promise.all([
      createObservationPng(imageA, WHITE_BACKGROUND),
      createObservationPng(imageB, BLACK_BACKGROUND),
    ]);
  });

  afterAll(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it("prints the version", async () => {
    const result = await runCli(["--version"]);
    expect(result.code).toBe(0);
    expect(result.stdout).toMatch(/alphaforge 0\.9\.0/);
  });

  it("prints the version for the bare version command", async () => {
    const result = await runCli(["version"]);
    expect(result.code).toBe(0);
    expect(result.stdout).toMatch(/alphaforge 0\.9\.0/);
  });

  it("prints help without arguments", async () => {
    const result = await runCli([]);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("reconstruct");
    expect(result.stdout).toContain("analyze");
  });

  it("prints help for the bare help command", async () => {
    const result = await runCli(["help"]);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("Usage:");
    expect(result.stdout).toContain("reconstruct");
  });

  it("prints reconstruct-specific help", async () => {
    const viaFlag = await runCli(["reconstruct", "--help"]);
    expect(viaFlag.code).toBe(0);
    expect(viaFlag.stdout).toContain("alphaforge reconstruct");
    expect(viaFlag.stdout).toContain("--input-a");

    const viaCommand = await runCli(["help", "reconstruct"]);
    expect(viaCommand.code).toBe(0);
    expect(viaCommand.stdout).toEqual(viaFlag.stdout);
  });

  it("prints analyze-specific help", async () => {
    const viaFlag = await runCli(["analyze", "--help"]);
    expect(viaFlag.code).toBe(0);
    expect(viaFlag.stdout).toContain("alphaforge analyze");
    expect(viaFlag.stdout).toContain("--strategy");

    const viaCommand = await runCli(["help", "analyze"]);
    expect(viaCommand.code).toBe(0);
    expect(viaCommand.stdout).toEqual(viaFlag.stdout);
  });

  it("rejects an unknown command with exit code 2", async () => {
    const result = await runCli(["frobnicate"]);
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("Unknown command");
  });

  it("rejects a missing required flag with exit code 2", async () => {
    const result = await runCli(["reconstruct", "--input-a", imageA, "--input-b", imageB]);
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("output");
  });

  it("rejects a solo background flag with exit code 2", async () => {
    const result = await runCli([
      "reconstruct",
      "--input-a",
      imageA,
      "--input-b",
      imageB,
      "--output",
      join(tempDir, "out.png"),
      "--background-a",
      "255,255,255",
    ]);
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("--background-b");
  });

  it("reconstructs with auto-detected backgrounds", async () => {
    const output = join(tempDir, "auto.png");
    const result = await runCli([
      "reconstruct",
      "--input-a",
      imageA,
      "--input-b",
      imageB,
      "--output",
      output,
    ]);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("Reconstructed image written");
    const bytes = await readFile(output);
    expect(bytes.length).toBeGreaterThan(0);
  });

  it("reconstructs with declared backgrounds and cleanup flags", async () => {
    const output = join(tempDir, "declared.png");
    const result = await runCli([
      "reconstruct",
      "--input-a",
      imageA,
      "--input-b",
      imageB,
      "--output",
      output,
      "--background-a",
      "255,255,255",
      "--background-b",
      "0,0,0",
      "--trim",
      "--threshold-low",
      "0.05",
      "--threshold-high",
      "0.95",
      "--noise-removal",
      "4",
      "--median-filter",
      "3",
      "--decontaminate-background",
      "0,0,0",
    ]);
    expect(result.code).toBe(0);
    const bytes = await readFile(output);
    expect(bytes.length).toBeGreaterThan(0);
  });

  it("produces byte-identical output across repeated runs", async () => {
    const commonArgs = [
      "reconstruct",
      "--input-a",
      imageA,
      "--input-b",
      imageB,
      "--background-a",
      "255,255,255",
      "--background-b",
      "0,0,0",
      "--validate-background",
      "--background-border-width",
      "6",
      "--background-threshold",
      "0.1",
      "--trim",
      "--threshold-low",
      "0.05",
      "--threshold-high",
      "0.95",
      "--noise-removal",
      "4",
      "--median-filter",
      "3",
      "--decontaminate-background",
      "0,0,0",
    ];
    const first = join(tempDir, "determinism-1.png");
    const second = join(tempDir, "determinism-2.png");
    const firstRun = await runCli([...commonArgs, "--output", first]);
    const secondRun = await runCli([...commonArgs, "--output", second]);
    expect(firstRun.code).toBe(0);
    expect(secondRun.code).toBe(0);
    const firstBytes = await readFile(first);
    const secondBytes = await readFile(second);
    expect(firstBytes.length).toBeGreaterThan(0);
    expect(Buffer.compare(firstBytes, secondBytes)).toBe(0);
  });

  it("prints a verbose summary", async () => {
    const output = join(tempDir, "verbose.png");
    const result = await runCli([
      "reconstruct",
      "--input-a",
      imageA,
      "--input-b",
      imageB,
      "--output",
      output,
      "--verbose",
    ]);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("Pipeline execution summary:");
    expect(result.stdout).toContain("Background:");
    expect(result.stdout).toContain("Output:");
  });

  it("suppresses the success message with --quiet", async () => {
    const output = join(tempDir, "quiet.png");
    const result = await runCli([
      "reconstruct",
      "--input-a",
      imageA,
      "--input-b",
      imageB,
      "--output",
      output,
      "--quiet",
    ]);
    expect(result.code).toBe(0);
    expect(result.stdout).toBe("");
  });

  it("fails on a missing input image with exit code 1 and cause detail", async () => {
    const result = await runCli([
      "reconstruct",
      "--input-a",
      join(tempDir, "missing.png"),
      "--input-b",
      imageB,
      "--output",
      join(tempDir, "never.png"),
    ]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("Cannot read image");
    expect(result.stderr).toContain("missing.png");
    expect(result.stderr).toContain("Failed to load image from");
  });

  it("fails analyze on a missing image with the image path", async () => {
    const result = await runCli(["analyze", "--input", join(tempDir, "missing.png")]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("Cannot read image");
    expect(result.stderr).toContain("missing.png");
  });

  it("analyzes a background", async () => {
    const result = await runCli(["analyze", "--input", imageA]);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("1.0000");
  });

  it("analyzes a background in quiet mode", async () => {
    const result = await runCli(["analyze", "--input", imageB, "--quiet"]);
    expect(result.code).toBe(0);
    expect(result.stdout.trim()).toBe("0, 0, 0");
  });

  it("rejects --verbose with --quiet for analyze", async () => {
    const result = await runCli(["analyze", "--input", imageA, "--verbose", "--quiet"]);
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("--verbose and --quiet");
  });
});
