/**
 * Help text for the alphaforge CLI.
 *
 * The general help text is version-injected by the entry point so the version
 * has a single source of truth (the public VERSION constant).
 */

export function getHelpText(version: string): string {
  return `AlphaForge ${version} - deterministic two-observation alpha reconstruction.

Usage:
  alphaforge <command> [options]

Commands:
  reconstruct    Reconstruct alpha and foreground from two observations.
  analyze        Estimate the background color of a single image border.
  help           Show this help text.
  version        Print the version.

Global options:
  -h, --help     Show help.
  -v, --version  Print the version.

Run "alphaforge <command> --help" for command-specific help.

Exit codes:
  0  Success.
  1  Processing error (invalid image, pipeline failure, I/O error).
  2  Usage error (unknown command, invalid or missing flags).
`;
}

export const RECONSTRUCT_HELP = `alphaforge reconstruct - reconstruct alpha and foreground.

Usage:
  alphaforge reconstruct --input-a <path> --input-b <path> --output <path> [options]

Required:
  --input-a <path>       First observation image (PNG, RGB or RGBA).
  --input-b <path>       Second observation image (PNG, RGB or RGBA).
  --output <path>        Destination PNG path for the reconstructed image.

Background:
  --background <mode>    "auto" (default) detects backgrounds from image borders.
                         Cannot be combined with --background-a/--background-b.
  --background-a <rgb>   Explicit background A color (e.g. 0,0,0). Must be
                         paired with --background-b.
  --background-b <rgb>   Explicit background B color. Must be paired with
                         --background-a.
  --background-strategy <s>  Detection strategy: border-mean (default),
                         border-median, or histogram-peak.
  --validate-background  Compare measured vs declared backgrounds and fail on
                         mismatch.
  --background-border-width <n>   Border strip width in pixels for validation.
                         Requires --validate-background.
  --background-threshold <t>      Max accepted background mismatch (0-1).
                         Requires --validate-background.
  --fail-on-unreliable-background  Fail when auto-detection is unreliable.

Cleanup stages:
  --threshold-low <a>    Lower alpha threshold (0-1). Pairs with --threshold-high.
  --threshold-high <b>   Upper alpha threshold (0-1). Pairs with --threshold-low.
  --noise-removal <n>    Remove connected artifacts smaller than n pixels.
  --noise-connectivity <c>  4 or 8. Requires --noise-removal.
  --median-filter <n>    Median filter window size (odd integer).
  --morphology-open <spec>    Morphological opening, e.g. disc,3 or square,3.
  --morphology-closing <spec> Morphological closing, e.g. disc,3 or square,3.
  --decontaminate-background <rgb>   Background color for decontamination.
  --decontaminate-strength <t>       Decontamination strength (0-1).
  --decontaminate-distance <t>       Decontamination distance threshold (0-1).

Output:
  --trim                Trim fully transparent borders from the result.
  --trim-threshold <t>  Alpha value below which pixels are trimmed (default 0.001).
                        Requires --trim.

Diagnostics:
  --verbose             Print a pipeline execution summary.
  --quiet               Suppress the success message.
`;

export const ANALYZE_HELP = `alphaforge analyze - estimate a background color.

Usage:
  alphaforge analyze --input <path> [options]

Required:
  --input <path>    Image to analyze (PNG, RGB or RGBA).

Options:
  --strategy <s>       border-mean (default), border-median, or histogram-peak.
  --border-width <n>   Border strip width in pixels.
  --histogram-bins <n> Histogram bins per channel for histogram-peak (2-4096).
  --verbose            Print the full analysis result.
  --quiet              Print only the sRGB color values.
`;
