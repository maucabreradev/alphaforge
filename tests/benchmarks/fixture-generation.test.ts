import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  loadImage,
  measureBackgroundColor,
  srgbToLinear,
  validateImages,
} from "../../src/index.js";

const execFileAsync = promisify(execFile);
const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const GENERATOR_SCRIPT = join(REPO_ROOT, "benchmarks", "fixtures", "generators", "generate.mjs");
const GENERATORS_DIR = join(REPO_ROOT, "benchmarks", "fixtures", "generators");
const SYNTHETIC_SUITE = join(REPO_ROOT, "benchmarks", "datasets", "synthetic.json");

const ALLOWED_IMPORT_SOURCES = new Set([
  "node:fs",
  "node:fs/promises",
  "node:path",
  "node:url",
  "sharp",
  "../../../dist/index.js",
]);

let outputDirA: string;
let outputDirB: string;

async function generatedFiles(directory: string): Promise<string[]> {
  const names = await readdir(directory);
  return names.filter((name) => name.endsWith(".png")).sort();
}

describe("synthetic fixture generation end to end", () => {
  beforeAll(async () => {
    outputDirA = await mkdtemp(join(tmpdir(), "alphaforge-fixtures-"));
    outputDirB = await mkdtemp(join(tmpdir(), "alphaforge-fixtures-"));
    const { stdout } = await execFileAsync("node", [GENERATOR_SCRIPT, "--out", outputDirA], {
      cwd: REPO_ROOT,
    });
    expect(stdout).toContain("Generated 15 fixtures");
  });

  afterAll(async () => {
    await execFileAsync("rm", ["-rf", outputDirA, outputDirB], { cwd: REPO_ROOT });
  });

  it("writes four files per fixture", async () => {
    const files = await generatedFiles(outputDirA);
    expect(files).toHaveLength(60);

    const ids = new Set(files.map((name) => name.replace(/-(a|b|alpha|foreground)\.png$/, "")));
    expect(ids.size).toBe(15);

    const kinds = new Set(
      files.map((name) => name.replace(/^.+-(a|b|alpha|foreground)\.png$/, "$1")),
    );
    expect(kinds).toEqual(new Set(["a", "b", "alpha", "foreground"]));
  });

  it("produces byte-identical output across runs", async () => {
    await execFileAsync("node", [GENERATOR_SCRIPT, "--out", outputDirB], { cwd: REPO_ROOT });

    const filesA = await generatedFiles(outputDirA);
    const filesB = await generatedFiles(outputDirB);
    expect(filesB).toEqual(filesA);

    for (const name of filesA) {
      const bytesA = await readFile(join(outputDirA, name));
      const bytesB = await readFile(join(outputDirB, name));
      expect(Buffer.compare(bytesA, bytesB), `file ${name} differs between runs`).toBe(0);
    }
  });

  it("generates observations that pass public validation", async () => {
    const files = await generatedFiles(outputDirA);
    const ids = new Set(
      files
        .filter((name) => name.endsWith("-a.png") || name.endsWith("-b.png"))
        .map((name) => name.replace(/-(a|b)\.png$/, "")),
    );

    for (const id of ids) {
      const observationA = await loadImage(join(outputDirA, `${id}-a.png`));
      const observationB = await loadImage(join(outputDirA, `${id}-b.png`));

      for (const observation of [observationA, observationB]) {
        expect(observation.width).toBe(256);
        expect(observation.height).toBe(256);
        expect(observation.channels).toBe(4);
      }

      const result = validateImages(observationA, observationB);
      expect(result.isValid, `validation failed for ${id}`).toBe(true);

      const linear = srgbToLinear(observationA);
      let inRange = true;
      for (const value of linear.data) {
        if (!Number.isFinite(value) || value < 0 || value > 1) {
          inRange = false;
          break;
        }
      }
      expect(inRange, `linearized values out of range for ${id}`).toBe(true);
    }
  });

  it("matches the declared backgrounds at transparent borders", async () => {
    const manifest = JSON.parse(await readFile(SYNTHETIC_SUITE, "utf-8"));
    const cases = manifest.cases as Array<{
      id: string;
      enabled: boolean;
      inputs: { backgroundA: number[]; backgroundB: number[] };
    }>;

    let checkedCount = 0;
    for (const case_ of cases.filter((entry) => entry.enabled)) {
      const alphaImage = await loadImage(join(outputDirA, `${case_.id}-alpha.png`));
      const borderWidth = 4;
      let maxBorderAlpha = 0;
      for (let y = 0; y < 256; y += 1) {
        for (let x = 0; x < 256; x += 1) {
          const inBorder =
            y < borderWidth || y >= 256 - borderWidth || x < borderWidth || x >= 256 - borderWidth;
          if (inBorder) {
            maxBorderAlpha = Math.max(maxBorderAlpha, alphaImage.data[(y * 256 + x) * 4] / 255);
          }
        }
      }

      if (maxBorderAlpha > 0.01) {
        // The fixture covers the border (e.g. a full-image gradient), so the
        // border is not pure background and no background match is expected.
        continue;
      }

      const observationA = await loadImage(join(outputDirA, `${case_.id}-a.png`));
      const observationB = await loadImage(join(outputDirA, `${case_.id}-b.png`));
      checkedCount += 1;

      const measuredA = measureBackgroundColor(observationA);
      const measuredB = measureBackgroundColor(observationB);

      for (let channel = 0; channel < 3; channel += 1) {
        expect(
          Math.abs(measuredA.mean[channel] - case_.inputs.backgroundA[channel]),
          `backgroundA channel ${channel} for ${case_.id}`,
        ).toBeLessThan(0.02);
        expect(
          Math.abs(measuredB.mean[channel] - case_.inputs.backgroundB[channel]),
          `backgroundB channel ${channel} for ${case_.id}`,
        ).toBeLessThan(0.02);
      }
    }
    expect(checkedCount).toBeGreaterThanOrEqual(5);
  });

  it("encodes ground-truth alpha in the valid range", async () => {
    const files = await generatedFiles(outputDirA);
    const alphaFiles = files.filter((name) => name.endsWith("-alpha.png"));

    for (const name of alphaFiles) {
      const image = await loadImage(join(outputDirA, name));
      expect(image.width).toBe(256);
      expect(image.height).toBe(256);

      let inRange = true;
      for (let index = 0; index < image.data.length; index += 4) {
        const alpha = image.data[index] / 255;
        if (alpha < 0 || alpha > 1) {
          inRange = false;
          break;
        }
      }
      expect(inRange, `alpha out of range in ${name}`).toBe(true);
    }
  });
});

describe("generator isolation", () => {
  it("imports only the public API, sharp, and Node built-ins", async () => {
    const files = (await readdir(GENERATORS_DIR)).filter((name) => name.endsWith(".mjs"));
    expect(files.length).toBeGreaterThanOrEqual(6);

    for (const name of files) {
      const source = await readFile(join(GENERATORS_DIR, name), "utf-8");
      const imports = [...source.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);

      for (const sourceName of imports) {
        if (ALLOWED_IMPORT_SOURCES.has(sourceName)) {
          continue;
        }
        if (sourceName.startsWith("./") || sourceName.startsWith("../")) {
          // Relative imports must stay inside the generators directory.
          const resolved = new URL(sourceName, `file://${join(GENERATORS_DIR, name)}`).pathname;
          expect(
            resolved.startsWith(GENERATORS_DIR),
            `${name} imports outside: ${sourceName}`,
          ).toBe(true);
        } else {
          expect(
            ALLOWED_IMPORT_SOURCES.has(sourceName),
            `${name} imports non-public source: ${sourceName}`,
          ).toBe(true);
        }
      }
    }
  });
});
