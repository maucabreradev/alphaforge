import { execFile } from "node:child_process";
import { access, mkdtemp, readdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);

const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

const EXAMPLES = [
  "basic-reconstruction",
  "known-background-workflow",
  "automatic-background-analysis",
  "two-pass-alpha-mask-workflow",
  "cleanup-pipeline",
  "color-decontamination",
  "transparent-border-trimming",
  "full-production-workflow",
];

describe("examples/ structure", () => {
  it("has an index.mjs and README.md for each example", async () => {
    const examplesDir = join(REPO_ROOT, "examples");
    const entries = await readdir(examplesDir, { withFileTypes: true });
    const directories = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);

    expect(directories).toEqual(expect.arrayContaining(EXAMPLES));
    expect(directories).toHaveLength(EXAMPLES.length);

    for (const example of EXAMPLES) {
      const index = await readFile(join(examplesDir, example, "index.mjs"), "utf-8");
      const readme = await readFile(join(examplesDir, example, "README.md"), "utf-8");
      expect(index).toBeTruthy();
      expect(readme).toBeTruthy();
    }
  });

  it("uses only the public API or the compiled package entry", async () => {
    const examplesDir = join(REPO_ROOT, "examples");

    for (const example of EXAMPLES) {
      const index = await readFile(join(examplesDir, example, "index.mjs"), "utf-8");
      const importMatches = [...index.matchAll(/from\s+["']([^"']+)["']/g)];
      for (const [, source] of importMatches) {
        expect(source).toSatisfy(
          (value: string) =>
            value === "../../dist/index.js" || value === "alphaforge" || value.startsWith("node:"),
          `Example ${example} imports from non-public source: ${source}`,
        );
      }
    }
  });

  it("does not import internal src/ modules", async () => {
    const examplesDir = join(REPO_ROOT, "examples");

    for (const example of EXAMPLES) {
      const index = await readFile(join(examplesDir, example, "index.mjs"), "utf-8");
      expect(index).not.toContain('from "../../src/');
      expect(index).not.toContain('from "../src/');
      expect(index).not.toContain('from "src/');
    }
  });
});

describe("generate-synthetic-assets.mjs", () => {
  let outputDir: string;

  beforeAll(async () => {
    const distEntry = join(REPO_ROOT, "dist", "index.js");
    try {
      await access(distEntry);
    } catch {
      throw new Error(
        "Compiled public API entry not found. Run 'pnpm build' before running infrastructure tests.",
      );
    }

    outputDir = await mkdtemp(join(tmpdir(), "alphaforge-synthetic-"));
    await execFileAsync("node", ["scripts/generate-synthetic-assets.mjs", outputDir], {
      cwd: REPO_ROOT,
      timeout: 60_000,
    });
  });

  afterAll(async () => {
    await execFileAsync("rm", ["-rf", outputDir]);
  });

  it("generates the expected synthetic assets", async () => {
    const files = await readdir(outputDir);
    expect(files).toContain("original-reference.png");
    expect(files).toContain("observation-white.png");
    expect(files).toContain("observation-black.png");
  });

  it("produces assets that the validation workflow can process", async () => {
    const outputPath = join(outputDir, "result.png");
    const { stdout } = await execFileAsync(
      "node",
      [
        "validation/workflows/reconstruct-with-metrics.mjs",
        join(outputDir, "observation-white.png"),
        join(outputDir, "observation-black.png"),
        outputPath,
        "--reference",
        join(outputDir, "original-reference.png"),
      ],
      {
        cwd: REPO_ROOT,
        timeout: 60_000,
      },
    );

    expect(stdout).toContain("Validation run complete.");
    expect(stdout).toContain("Alpha reconstruction metrics:");
  });
});
