/**
 * Pure builder for the `--verbose` pipeline execution summary.
 *
 * The summary is derived from validated flags and pipeline results; it imports
 * no library code and is unit-testable without a build.
 */

export interface VerboseCrop {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface VerboseSummaryData {
  readonly source: "auto" | "declared";
  readonly strategy: string;
  readonly backgroundA: readonly [number, number, number];
  readonly backgroundB: readonly [number, number, number];
  readonly confidenceA?: number;
  readonly confidenceB?: number;
  readonly cleanupStages: readonly string[];
  readonly trimEnabled: boolean;
  readonly trimThreshold?: number;
  readonly width: number;
  readonly height: number;
  readonly crop?: VerboseCrop;
}

function formatColor(color: readonly [number, number, number]): string {
  return `(${color.map((value) => value.toFixed(4)).join(", ")})`;
}

/**
 * Build the verbose execution summary text.
 */
export function buildVerboseSummary(data: VerboseSummaryData): string {
  const lines: string[] = [];

  lines.push("Pipeline execution summary:");
  lines.push(
    `  Background: ${data.source === "auto" ? "auto-detected" : "declared"} (strategy: ${data.strategy})`,
  );
  const confidenceA =
    data.confidenceA !== undefined ? `, confidence ${data.confidenceA.toFixed(4)}` : "";
  const confidenceB =
    data.confidenceB !== undefined ? `, confidence ${data.confidenceB.toFixed(4)}` : "";
  lines.push(`    A: ${formatColor(data.backgroundA)}${confidenceA}`);
  lines.push(`    B: ${formatColor(data.backgroundB)}${confidenceB}`);

  if (data.cleanupStages.length === 0) {
    lines.push("  Cleanup stages: none");
  } else {
    lines.push(`  Cleanup stages: ${data.cleanupStages.join(", ")}`);
  }

  if (data.trimEnabled) {
    lines.push(`  Trim: enabled (alpha threshold ${(data.trimThreshold ?? 0.001).toFixed(4)})`);
  } else {
    lines.push("  Trim: disabled");
  }

  lines.push(`  Output: ${data.width}x${data.height} px`);

  if (data.crop !== undefined) {
    lines.push(
      `  Crop: x=${data.crop.x}, y=${data.crop.y}, ${data.crop.width}x${data.crop.height}`,
    );
  }

  return lines.join("\n") + "\n";
}
