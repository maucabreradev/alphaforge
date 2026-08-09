# AlphaForge CLI

AlphaForge ships a deterministic command-line interface for the reconstruction pipeline. The CLI is a thin consumer of the public `alphaforge` API: every operation goes through the compiled `dist/index.js` entry point, so behavior is identical to using the library directly.

## Installation

### From npm (published package)

```bash
npm install alphaforge
# or
pnpm add alphaforge
```

The `alphaforge` binary is available via `npx`:

```bash
npx alphaforge --version
```

### From source (development)

```bash
git clone https://github.com/maucabreradev/alphaforge.git
cd alphaforge
pnpm install
pnpm build
pnpm build:cli
```

Then run the CLI directly:

```bash
node cli/dist/cli.js --version
```

Or add `cli/dist/` to your PATH for direct `alphaforge` invocation.

## Commands Overview

| Command | Description |
|---------|-------------|
| `reconstruct` | Reconstruct alpha and foreground from two observations |
| `analyze` | Estimate the background color of a single image border |
| `help` | Show help text |
| `version` | Print the version |

## Global Options

| Option | Alias | Description |
|--------|-------|-------------|
| `--help` | `-h` | Show help text |
| `--version` | `-v` | Print version |

## `reconstruct`

Reconstruct alpha and foreground from two observations of the same asset rendered against different backgrounds.

### Required Flags

| Flag | Description |
|------|-------------|
| `--input-a <path>` | First observation image (PNG, JPEG, WebP, TIFF, GIF, AVIF, HEIF, RAW, SVG). |
| `--input-b <path>` | Second observation image (same formats as `--input-a`). |
| `--output <path>` | Destination PNG path for the reconstructed transparent image. |

### Background Flags

| Flag | Required | Default | Description |
|------|----------|---------|-------------|
| `--background <mode>` | No | `auto` | Background detection mode. Only `auto` is accepted. Cannot be combined with `--background-a`/`--background-b`. |
| `--background-a <rgb>` | Conditional | — | Explicit sRGB background color for observation A. Format: `r,g,b` (0-255). Must be paired with `--background-b`. |
| `--background-b <rgb>` | Conditional | — | Explicit sRGB background color for observation B. Format: `r,g,b` (0-255). Must be paired with `--background-a`. |
| `--background-strategy <strategy>` | No | `border-mean` | Detection strategy for auto mode: `border-mean`, `border-median`, or `histogram-peak`. |
| `--validate-background` | No | `false` | Compare declared backgrounds against measured border colors and fail on mismatch. |
| `--background-border-width <n>` | No | library default | Border strip width in pixels for validation. Requires `--validate-background`. |
| `--background-threshold <t>` | No | library default | Maximum accepted linear RGB distance between declared and measured backgrounds (0-1). Requires `--validate-background`. |
| `--fail-on-unreliable-background` | No | `false` | Exit with error when auto-detection reports unreliable estimate. |

**Background mode selection:**
- **Automatic (default):** Use `--background auto` (or omit) with `--background-strategy` to detect backgrounds from image borders.
- **Explicit:** Provide both `--background-a` and `--background-b` with sRGB colors. The `--background` flag must not be used.

### Cleanup Flags

All cleanup flags are optional. Cleanup stages are applied in this order: threshold → noise removal → median filter → morphology → color decontamination.

| Flag | Required | Description |
|------|----------|-------------|
| `--threshold-low <a>` / `--threshold-high <b>` | Both or neither | Alpha threshold stage. Pixels with alpha < `a` become 0; alpha > `b` become 1. `a` must be < `b`. Both in range [0, 1]. |
| `--noise-removal <n>` | No | Remove connected artifacts smaller than `n` pixels (positive integer). |
| `--noise-connectivity <c>` | No | Connectivity for noise removal: `4` or `8`. Default: `4`. Requires `--noise-removal`. |
| `--median-filter <n>` | No | Median filter window size (odd positive integer, e.g., 3, 5, 7). |
| `--morphology-open <shape,radius>` | No | Morphological opening. Shape: `square`, `disk`, or `cross`. Radius: non-negative integer. Example: `disk,1`. |
| `--morphology-closing <shape,radius>` | No | Morphological closing. Same format as opening. |
| `--decontaminate-background <rgb>` | No | sRGB background color for color decontamination (format: `r,g,b`). Required for decontamination. |
| `--decontaminate-strength <t>` | No | Decontamination strength (0-1). Default: `0.5`. Requires `--decontaminate-background`. |
| `--decontaminate-distance <t>` | No | Decontamination distance threshold (0-1). Default: `0.2`. Requires `--decontaminate-background`. |

### Output Flags

| Flag | Required | Default | Description |
|------|----------|---------|-------------|
| `--trim` | No | `false` | Trim fully transparent borders from the result. |
| `--trim-threshold <t>` | No | `0.001` | Alpha value below which pixels are trimmed (0-1). Requires `--trim`. |

### Diagnostic Flags

| Flag | Required | Default | Description |
|------|----------|---------|-------------|
| `--verbose` | No | `false` | Print pipeline execution summary (backgrounds, confidence, cleanup stages, trim, dimensions, crop). |
| `--quiet` | No | `false` | Suppress success message. Cannot be combined with `--verbose`. |

### `reconstruct` Examples

#### 1. Minimal reconstruction (auto background detection)

```bash
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png
```

#### 2. Reconstruction with explicit backgrounds

```bash
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png \
  --background-a 255,255,255 \
  --background-b 0,0,0
```

#### 3. Automatic background detection with specific strategy

```bash
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png \
  --background-strategy border-median
```

#### 4. Background validation (explicit backgrounds)

```bash
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png \
  --background-a 255,255,255 \
  --background-b 0,0,0 \
  --validate-background \
  --background-border-width 6 \
  --background-threshold 0.1
```

#### 5. Threshold cleanup

```bash
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png \
  --threshold-low 0.01 \
  --threshold-high 0.99
```

#### 6. Noise removal

```bash
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png \
  --noise-removal 4 \
  --noise-connectivity 4
```

#### 7. Median filtering

```bash
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png \
  --median-filter 3
```

#### 8. Morphological opening and closing

```bash
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png \
  --morphology-open disk,1 \
  --morphology-closing disk,1
```

#### 9. Color decontamination (halo reduction)

```bash
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png \
  --background-a 255,255,255 \
  --background-b 0,0,0 \
  --decontaminate-background 255,255,255 \
  --decontaminate-strength 0.5 \
  --decontaminate-distance 0.2
```

#### 10. Transparent-border trimming

```bash
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png \
  --trim
```

#### 11. Combined cleanup + decontamination + trim (production workflow)

```bash
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png \
  --background-a 255,255,255 \
  --background-b 0,0,0 \
  --threshold-low 0.01 --threshold-high 0.99 \
  --noise-removal 4 \
  --median-filter 3 \
  --morphology-open disk,1 --morphology-closing disk,1 \
  --decontaminate-background 255,255,255 \
  --decontaminate-strength 0.5 --decontaminate-distance 0.2 \
  --trim \
  --verbose
```

#### 12. Verbose debugging

```bash
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png \
  --verbose
```

**Example `--verbose` output:**

```
Pipeline execution summary:
  Background: auto-detected (strategy: border-mean)
    A: (1.0000, 1.0000, 1.0000), confidence 0.9998
    B: (0.0000, 0.0000, 0.0000), confidence 0.9999
  Cleanup stages: threshold, noiseRemoval, alphaMedianFilter, morphology (opening), morphology (closing), colorDecontamination
  Trim: enabled (alpha threshold 0.0010)
  Output: 512x512 px
  Crop: x=10, y=12, 490x486
Reconstructed image written to reconstructed.png (123456 bytes)
```

#### 13. Quiet/script-friendly execution

```bash
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png \
  --quiet
```

#### 14. Auto-detect with fail-on-unreliable-background

```bash
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png \
  --fail-on-unreliable-background
```

---

## `analyze`

Estimate the background color of a single image border using deterministic statistical analysis.

### Required Flags

| Flag | Description |
|------|-------------|
| `--input <path>` | Image to analyze (PNG, JPEG, WebP, TIFF, GIF, AVIF, HEIF, RAW, SVG). |

### Options

| Flag | Required | Default | Description |
|------|----------|---------|-------------|
| `--strategy <strategy>` | No | `border-mean` | Detection strategy: `border-mean`, `border-median`, or `histogram-peak`. |
| `--border-width <n>` | No | library default | Border strip width in pixels. |
| `--histogram-bins <n>` | No | library default | Histogram bins per channel for `histogram-peak` (2-4096). |
| `--verbose` | No | `false` | Print full analysis result (linear RGB, sRGB, confidence, reliability, concerns). |
| `--quiet` | No | `false` | Print only the sRGB color values (comma-separated). Cannot combine with `--verbose`. |

### `analyze` Examples

#### 1. Basic analysis (default strategy)

```bash
alphaforge analyze --input render-white.png
```

Output:
```
Background linear RGB: (1.000000, 1.000000, 1.000000) (sRGB 255, 255, 255, confidence 0.9999)
```

#### 2. Analysis with border-median strategy

```bash
alphaforge analyze --input render-white.png --strategy border-median
```

#### 3. Analysis with histogram-peak strategy

```bash
alphaforge analyze --input render-white.png --strategy histogram-peak --histogram-bins 64
```

#### 4. Verbose analysis output

```bash
alphaforge analyze --input render-white.png --verbose
```

**Example `--verbose` output:**

```
Background analysis (border-mean):
  Linear RGB: (1.0000, 1.0000, 1.0000)
  sRGB 8-bit: 255, 255, 255
  Confidence: 0.9998
  Reliability: reliable
  Sample count: 4096
  Variance: 0.0000, 0.0000, 0.0000
  Range: 1.0000, 1.0000, 1.0000
```

#### 5. Quiet mode (script-friendly)

```bash
alphaforge analyze --input render-white.png --quiet
```

Output:
```
255, 255, 255
```

---

## `help`

Print usage text. These are equivalent:

```bash
alphaforge help
alphaforge --help
alphaforge -h
alphaforge reconstruct --help
alphaforge help reconstruct
alphaforge analyze --help
alphaforge help analyze
```

## `version`

Print version. These are equivalent:

```bash
alphaforge version
alphaforge --version
alphaforge -v
```

---

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Success. |
| `1` | Processing error (invalid image, pipeline failure, I/O error, validation failure, unreliable background with `--fail-on-unreliable-background`). |
| `2` | Usage error (unknown command, invalid or missing flags, flag conflicts, malformed values). |

---

## Determinism

The CLI is deterministic: the same inputs and flags always produce the same output file. Auto-detected backgrounds, cleanup stages, and trimming all follow the deterministic library algorithms; no randomness or machine learning is involved.

---

## Input/Output Formats

**Input:** Any format supported by Sharp (PNG, JPEG, WebP, TIFF, GIF, AVIF, HEIF, RAW, SVG). The loader ensures an alpha channel (opaque for RGB inputs). Both observations must have identical dimensions.

**Output:** Always PNG (RGBA8) with transparency.

**Recommendations:**
- Use **PNG** for best quality (lossless, preserves exact pixel values).
- **JPEG** is supported but lossy compression artifacts can interfere with Porter-Duff reconstruction. Use high quality (low compression) if JPEG is required.
- **WebP** (lossless mode) is a good alternative to PNG.

---

## Background Mode: Automatic vs Explicit

| Aspect | Automatic (`--background auto`) | Explicit (`--background-a` + `--background-b`) |
|--------|----------------------------------|------------------------------------------------|
| When to use | You don't know exact background colors | You know the exact sRGB colors used for rendering |
| How it works | Analyzes image borders using `--background-strategy` | Uses your provided sRGB values (converted to linear RGB) |
| Reliability | Check `--verbose` confidence; use `--fail-on-unreliable-background` | Always uses your values; validate with `--validate-background` |
| Failure modes | Unreliable detection (low confidence, concerns) | Mismatch with image borders (if `--validate-background`) |

---

## Cleanup: When and How

| Problem | Recommended Flags |
|---------|-------------------|
| Noisy transparent pixels / speckles | `--noise-removal 4` (or larger for bigger artifacts) |
| Jagged / stair-step alpha edges | `--median-filter 3` (odd integer; 3, 5, 7...) |
| Thin gaps / disconnected regions | `--morphology-closing disk,1` |
| Thin protrusions / noise spikes | `--morphology-opening disk,1` |
| Semi-transparent pixels should be fully transparent/opaque | `--threshold-low 0.01 --threshold-high 0.99` |
| Color halo / background spill on edges | `--decontaminate-background <rgb> --decontaminate-strength 0.5 --decontaminate-distance 0.2` |
| Excess transparent margins | `--trim` (optionally `--trim-threshold`) |

**Order of application (fixed):** threshold → noise removal → median filter → morphology (opening) → morphology (closing) → color decontamination → trim

---

## Trim: When and How

| Problem | Recommended Flags |
|---------|-------------------|
| Large transparent borders around asset | `--trim` |
| Trim cuts into semi-transparent edges | Increase `--trim-threshold` (e.g., `0.01`) |
| Trim doesn't remove enough | Decrease `--trim-threshold` (e.g., `0.0001` or `0` for exact) |

**Note:** Trim runs after all cleanup stages. If cleanup leaves residual low-alpha pixels, trim may not remove them. Run cleanup first, then trim.

---

## Common Errors and Troubleshooting

| Error | Cause | Fix |
|-------|-------|-----|
| `Missing required flag --input-a` | Required flag omitted | Provide all three: `--input-a`, `--input-b`, `--output` |
| `--background-a and --background-b must be provided together` | Only one explicit background given | Provide both or neither |
| `Flag --background cannot be combined with --background-a or --background-b` | Mixed background modes | Use either `--background auto` OR `--background-a`/`--background-b` |
| `--threshold-low must be strictly less than --threshold-high` | Invalid threshold values | Ensure low < high, both in [0, 1] |
| `--noise-connectivity requires --noise-removal` | Connectivity without noise removal | Add `--noise-removal <n>` |
| `--decontaminate-strength requires --decontaminate-background` | Strength without background | Add `--decontaminate-background <rgb>` |
| `--trim-threshold requires --trim` | Threshold without trim | Add `--trim` |
| `--verbose and --quiet cannot be used together` | Conflicting diagnostics | Choose one |
| `Cannot read image ... Failed to load image from` | File not found / corrupt / unsupported | Verify path exists; try PNG; check file integrity |
| `Background mismatch: ...` | Declared colors don't match image borders | Use `--background auto` or correct `--background-a`/`--background-b`; adjust `--background-threshold` |
| `Auto-detected background is unreliable for observation(s) A` | Low confidence in auto detection | Use explicit backgrounds; improve input images; remove `--fail-on-unreliable-background` |
| `Dimensions are incompatible` | Observations have different sizes | Ensure both images have identical width × height |

---

## Development

The CLI lives in `cli/` and is built with the rest of the package:

```bash
pnpm build
pnpm build:cli
pnpm test
```

The CLI never imports from `src/`; a boundary-guard test (`tests/cli/cli-boundary.test.ts`) enforces that all library access goes through the compiled `dist/index.js` entry point. Build the library before running the CLI integration tests (`tests/cli/cli-integration.test.ts`), which assert that `dist/index.js` and `cli/dist/cli.js` exist.