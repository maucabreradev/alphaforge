import { describe, expect, it } from "vitest";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";

const REPO_ROOT = process.cwd();
const CLI_SRC = join(REPO_ROOT, "cli", "src");
const DIST_ENTRY = join(REPO_ROOT, "dist", "index.js");

export interface ImportVerdict {
  readonly allowed: boolean;
  readonly reason?: string;
}

/**
 * Classify a single import specifier against the CLI boundary policy.
 *
 * Allowed import targets:
 * - Node built-ins (`node:*`).
 * - Relative modules inside `cli/src` (sibling CLI modules).
 * - The compiled public API entry point (`dist/index.js`).
 *
 * Everything else is forbidden, including direct imports of internal
 * `src/` modules, compiled `dist/` submodules that bypass the public
 * entry point, and bare package specifiers.
 */
export function classifyImport(specifier: string, fromFile: string): ImportVerdict {
  if (specifier.startsWith("node:")) {
    return { allowed: true };
  }

  if (!specifier.startsWith(".")) {
    return { allowed: false, reason: `bare specifier "${specifier}" is not a Node built-in` };
  }

  const resolved = resolve(dirname(fromFile), specifier);

  if (resolved === DIST_ENTRY) {
    return { allowed: true };
  }

  const cliPrefix = CLI_SRC + sep;
  if (resolved.startsWith(cliPrefix) || resolved === CLI_SRC) {
    return { allowed: true };
  }

  const repoPrefix = REPO_ROOT + sep;
  if (resolved.startsWith(repoPrefix + "src" + sep)) {
    return { allowed: false, reason: `imports library internals from src/` };
  }
  if (resolved.startsWith(repoPrefix + "dist" + sep)) {
    return { allowed: false, reason: `bypasses the public entry point via dist/` };
  }

  return { allowed: false, reason: `resolves outside the allowed boundary` };
}

async function listSourceFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listSourceFiles(full)));
    } else if (entry.name.endsWith(".ts")) {
      files.push(full);
    }
  }
  return files;
}

function collectImportSpecifiers(source: string): string[] {
  return [...source.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);
}

describe("classifyImport", () => {
  const fromCliRoot = join(CLI_SRC, "cli.ts");
  const fromCommand = join(CLI_SRC, "commands", "analyze.ts");
  const fromOption = join(CLI_SRC, "options", "map-pipeline.ts");

  it("allows Node built-ins", () => {
    expect(classifyImport("node:util", fromCliRoot)).toEqual({ allowed: true });
    expect(classifyImport("node:fs/promises", fromCliRoot)).toEqual({ allowed: true });
  });

  it("allows relative sibling modules inside cli/src", () => {
    expect(classifyImport("./errors.js", fromCliRoot)).toEqual({ allowed: true });
    expect(classifyImport("../errors.js", fromCommand)).toEqual({ allowed: true });
  });

  it("allows the public API entry point at the correct relative depth", () => {
    expect(classifyImport("../../dist/index.js", fromCliRoot)).toEqual({ allowed: true });
    expect(classifyImport("../../../dist/index.js", fromCommand)).toEqual({ allowed: true });
    expect(classifyImport("../../../dist/index.js", fromOption)).toEqual({ allowed: true });
  });

  it("rejects direct imports from dist submodules", () => {
    expect(classifyImport("../../dist/color/index.js", fromCliRoot)).toMatchObject({
      allowed: false,
    });
    expect(classifyImport("../../../dist/cleanup/index.js", fromCommand)).toMatchObject({
      allowed: false,
    });
  });

  it("rejects imports from library internals in src/", () => {
    expect(classifyImport("../../src/io/index.js", fromCliRoot)).toMatchObject({ allowed: false });
    expect(classifyImport("../../../src/pipeline/index.js", fromOption)).toMatchObject({
      allowed: false,
    });
  });

  it("rejects bare package specifiers", () => {
    expect(classifyImport("sharp", fromCliRoot)).toMatchObject({ allowed: false });
    expect(classifyImport("alphaforge", fromCliRoot)).toMatchObject({ allowed: false });
  });

  it("rejects absolute paths outside the boundary", () => {
    expect(classifyImport("/tmp/anything.js", fromCliRoot)).toMatchObject({ allowed: false });
  });
});

describe("CLI boundary guard", () => {
  it("keeps every cli/src import inside the allowed boundary", async () => {
    const files = await listSourceFiles(CLI_SRC);
    expect(files.length).toBeGreaterThan(0);

    const violations: string[] = [];
    for (const file of files) {
      const source = await readFile(file, "utf8");
      for (const specifier of collectImportSpecifiers(source)) {
        const verdict = classifyImport(specifier, file);
        if (!verdict.allowed) {
          violations.push(
            `${relative(REPO_ROOT, file)}: "${specifier}" -> ${verdict.reason ?? "forbidden"}`,
          );
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("requires at least one reference to the public entry point", async () => {
    const files = await listSourceFiles(CLI_SRC);
    const specifiers = new Set<string>();
    for (const file of files) {
      const source = await readFile(file, "utf8");
      for (const specifier of collectImportSpecifiers(source)) {
        specifiers.add(specifier);
      }
    }
    const publicEntryRefs = [...specifiers].filter((specifier) =>
      specifier.endsWith("dist/index.js"),
    );
    expect(publicEntryRefs.length).toBeGreaterThan(0);
  });
});
