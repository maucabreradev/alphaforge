#!/usr/bin/env node
/**
 * AlphaForge CLI entry point.
 *
 * Consumes AlphaForge exclusively through the public API in `dist/index.js`.
 * Exit codes:
 *   0 - success
 *   1 - processing error
 *   2 - usage error
 */

import { VERSION } from "../../dist/index.js";
import { renderError } from "./errors.js";
import { parseCli } from "./parse/args.js";
import { runAnalyze } from "./commands/analyze.js";
import { runReconstruct } from "./commands/reconstruct.js";
import { ANALYZE_HELP, getHelpText, RECONSTRUCT_HELP } from "./commands/help.js";

function printHelp(topic: "reconstruct" | "analyze" | undefined): void {
  if (topic === "reconstruct") {
    process.stdout.write(RECONSTRUCT_HELP);
  } else if (topic === "analyze") {
    process.stdout.write(ANALYZE_HELP);
  } else {
    process.stdout.write(getHelpText(VERSION));
  }
}

async function run(argv: readonly string[]): Promise<number> {
  const parsed = parseCli(argv);

  switch (parsed.command) {
    case "help":
      printHelp(parsed.topic);
      return 0;
    case "version":
      process.stdout.write(`alphaforge ${VERSION}\n`);
      return 0;
    case "reconstruct":
      return runReconstruct(parsed.values);
    case "analyze":
      return runAnalyze(parsed.values);
  }
}

async function main(argv: readonly string[]): Promise<void> {
  try {
    const exitCode = await run(argv);
    process.exitCode = exitCode;
  } catch (error) {
    const rendered = renderError(error);
    process.stderr.write(`alphaforge: ${rendered.message}\n`);
    process.exitCode = rendered.exitCode;
  }
}

void main(process.argv.slice(2));
