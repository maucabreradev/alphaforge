# Manual Testing Cookbook

This cookbook provides a progressive workflow for manually evaluating AlphaForge. It is designed for someone cloning the repository for the first time who wants to test AlphaForge with real or synthetic assets.

All commands assume you are in the repository root after cloning.

## 1. Prerequisites

- Node.js 20+
- pnpm 9+

## 2. Install Dependencies

```bash
pnpm install
```

## 3. Build the Project

```bash
pnpm build
```

This compiles TypeScript to `dist/` (the library entry point).

## 4. Build the CLI

```bash
pnpm build:cli
```

This compiles the CLI to `cli/dist/cli.js`.

## 5. Run the Simplest Example

```bash
cd examples/basic-reconstruction
node index.mjs
```

**Expected:** Fails with "observation-a.png not found" — you need input images first.

## 6. Generate Synthetic Observations

```bash
cd ../..
node scripts/generate-synthetic-assets.mjs
```

This creates test assets in `validation/outputs/synthetic/`:
- `original-reference.png` — ground truth RGBA
- `observation-white.png` — asset over white background
- `observation-black.png` — asset over black background

## 7. Run Basic Reconstruction (CLI)

```bash
alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.png \
  --input-b validation/outputs/synthetic/observation-black.png \
  --output test-basic.png \
  --trim
```

**Expected:** `test-basic.png` created with transparent background, trimmed to content.

## 8. Run Basic Reconstruction (Library)

```bash
cd examples/basic-reconstruction
cp ../../validation/outputs/synthetic/observation-white.png .
cp ../../validation/outputs/synthetic/observation-black.png .
node index.mjs
```

**Expected:** `output.png` created in `examples/basic-reconstruction/`.

## 9. Test Explicit Backgrounds

```bash
alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.png \
  --input-b validation/outputs/synthetic/observation-black.png \
  --output test-explicit.png \
  --background-a 255,255,255 \
  --background-b 0,0,0 \
  --trim
```

**Expected:** Same result as auto-detection (synthetic assets use pure white/black).

## 10. Test Automatic Background Analysis

```bash
alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.png \
  --input-b validation/outputs/synthetic/observation-black.png \
  --output test-auto.png \
  --background-strategy border-median \
  --trim
```

Or analyze first:

```bash
alphaforge analyze --input validation/outputs/synthetic/observation-white.png --verbose
alphaforge analyze --input validation/outputs/synthetic/observation-black.png --verbose
```

**Expected:** Analysis prints linear RGB background, confidence, and reliability.

## 11. Test Background Validation

```bash
alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.png \
  --input-b validation/outputs/synthetic/observation-black.png \
  --output test-validation.png \
  --background-a 255,255,255 \
  --background-b 0,0,0 \
  --validate-background \
  --background-border-width 6 \
  --background-threshold 0.1 \
  --trim
```

**Expected:** Success (declared colors match synthetic borders exactly).

To see validation fail, use wrong colors:

```bash
alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.png \
  --input-b validation/outputs/synthetic/observation-black.png \
  --output test-validation-fail.png \
  --background-a 200,200,200 \
  --background-b 50,50,50 \
  --validate-background \
  --background-threshold 0.05
```

**Expected:** Exit code 1 with `Background mismatch` error.

## 12. Test Cleanup Stages

### Threshold cleanup
```bash
alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.png \
  --input-b validation/outputs/synthetic/observation-black.png \
  --output test-threshold.png \
  --threshold-low 0.01 --threshold-high 0.99 \
  --trim
```

### Noise removal
```bash
alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.png \
  --input-b validation/outputs/synthetic/observation-black.png \
  --output test-noise.png \
  --noise-removal 4 \
  --trim
```

### Median filtering
```bash
alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.png \
  --input-b validation/outputs/synthetic/observation-black.png \
  --output test-median.png \
  --median-filter 3 \
  --trim
```

### Morphological opening + closing
```bash
alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.png \
  --input-b validation/outputs/synthetic/observation-black.png \
  --output test-morph.png \
  --morphology-open disk,1 \
  --morphology-closing disk,1 \
  --trim
```

### Color decontamination
```bash
alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.png \
  --input-b validation/outputs/synthetic/observation-black.png \
  --output test-decontam.png \
  --decontaminate-background 255,255,255 \
  --decontaminate-strength 0.5 \
  --decontaminate-distance 0.2 \
  --trim
```

## 13. Test Transparent-Border Trimming

```bash
alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.png \
  --input-b validation/outputs/synthetic/observation-black.png \
  --output test-trim.png \
  --trim
```

**Expected:** Output cropped to tight bounding box. Check `--verbose` for crop rectangle.

Custom trim threshold:
```bash
alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.png \
  --input-b validation/outputs/synthetic/observation-black.png \
  --output test-trim-custom.png \
  --trim --trim-threshold 0.01
```

## 14. Test Combined Production Workflow

```bash
alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.png \
  --input-b validation/outputs/synthetic/observation-black.png \
  --output test-full.png \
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

## 15. Test Different Input Image Formats

The synthetic generator creates PNG. To test other formats, convert using ImageMagick or Sharp:

```bash
# Convert to JPEG (requires ImageMagick or similar)
magick validation/outputs/synthetic/observation-white.png validation/outputs/synthetic/observation-white.jpg
magick validation/outputs/synthetic/observation-black.png validation/outputs/synthetic/observation-black.jpg

# Test JPEG input
alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.jpg \
  --input-b validation/outputs/synthetic/observation-black.jpg \
  --output test-jpeg.png \
  --trim

# Convert to WebP
magick validation/outputs/synthetic/observation-white.png validation/outputs/synthetic/observation-white.webp
magick validation/outputs/synthetic/observation-black.png validation/outputs/synthetic/observation-black.webp

alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.webp \
  --input-b validation/outputs/synthetic/observation-black.webp \
  --output test-webp.png \
  --trim
```

**Note:** JPEG compression artifacts may affect reconstruction quality. Use high quality (e.g., `-quality 95`) if converting manually.

## 16. Inspect Output Dimensions and Transparency

```bash
# Check dimensions (requires ImageMagick)
magick identify test-basic.png

# Or use the analyze command on output (shows it's opaque PNG with alpha)
alphaforge analyze --input test-basic.png --quiet
```

## 17. Compare Outputs Deterministically

```bash
# Run twice with identical flags
alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.png \
  --input-b validation/outputs/synthetic/observation-black.png \
  --output test-det-1.png \
  --background-a 255,255,255 --background-b 0,0,0 \
  --threshold-low 0.01 --threshold-high 0.99 \
  --noise-removal 4 --median-filter 3 \
  --trim

alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.png \
  --input-b validation/outputs/synthetic/observation-black.png \
  --output test-det-2.png \
  --background-a 255,255,255 --background-b 0,0,0 \
  --threshold-low 0.01 --threshold-high 0.99 \
  --noise-removal 4 --median-filter 3 \
  --trim

# Compare (requires ImageMagick or cmp)
cmp test-det-1.png test-det-2.png && echo "IDENTICAL"
```

**Expected:** Files are byte-identical (deterministic output).

## 18. Diagnose Noisy Transparent Borders

If your output has speckles or noise in transparent areas:

```bash
# 1. Try threshold cleanup
alphaforge reconstruct \
  --input-a your-white.png --input-b your-black.png \
  --output test.png \
  --threshold-low 0.01 --threshold-high 0.99 \
  --trim

# 2. If noise persists, add noise removal
alphaforge reconstruct \
  --input-a your-white.png --input-b your-black.png \
  --output test.png \
  --threshold-low 0.01 --threshold-high 0.99 \
  --noise-removal 4 \
  --trim

# 3. If isolated pixels remain, add median filter
alphaforge reconstruct \
  --input-a your-white.png --input-b your-black.png \
  --output test.png \
  --threshold-low 0.01 --threshold-high 0.99 \
  --noise-removal 4 \
  --median-filter 3 \
  --trim
```

## 19. Diagnose Unreliable Background Estimation

If `--verbose` shows low confidence or `unreliable`:

```bash
# Check analysis first
alphaforge analyze --input your-white.png --verbose
alphaforge analyze --input your-black.png --verbose

# Try different strategy
alphaforge reconstruct \
  --input-a your-white.png --input-b your-black.png \
  --output test.png \
  --background-strategy border-median \
  --trim

# Or use explicit backgrounds
alphaforge reconstruct \
  --input-a your-white.png --input-b your-black.png \
  --output test.png \
  --background-a 255,255,255 --background-b 0,0,0 \
  --trim
```

**Common causes of unreliable detection:**
- Foreground touches image border
- Non-uniform background (gradient, texture)
- Image too small
- High compression artifacts (JPEG)

## 20. Run Validation Workflows

```bash
# Generate assets (if not already done)
node scripts/generate-synthetic-assets.mjs

# Run validation workflow with metrics
node validation/workflows/reconstruct-with-metrics.mjs \
  validation/outputs/synthetic/observation-white.png \
  validation/outputs/synthetic/observation-black.png \
  validation/outputs/synthetic/result.png \
  --reference validation/outputs/synthetic/original-reference.png \
  --debug
```

This produces:
- `result.png` — reconstructed output
- `result.debug-alpha-matte.png` — alpha visualization
- `result.debug-foreground.png` — foreground visualization
- Alpha quality metrics (MAE, max error, threshold percentages)

## 21. Run Benchmarks

```bash
# Full benchmark + golden regression (CI gate)
pnpm benchmark:test

# Performance baseline (local only)
pnpm benchmark:perf
```

**Expected:** `benchmark:test` exits 0 if no quality regressions; `benchmark:perf` reports timing.

## 22. Run Examples

Each example demonstrates one concept:

```bash
# Basic reconstruction
cd examples/basic-reconstruction
cp ../../validation/outputs/synthetic/observation-white.png .
cp ../../validation/outputs/synthetic/observation-black.png .
node index.mjs

# Known background workflow
cd ../known-background-workflow
cp ../../validation/outputs/synthetic/observation-white.png .
cp ../../validation/outputs/synthetic/observation-black.png .
node index.mjs

# Automatic background analysis
cd ../automatic-background-analysis
cp ../../validation/outputs/synthetic/observation-white.png .
cp ../../validation/outputs/synthetic/observation-black.png .
node index.mjs

# Two-pass alpha mask workflow
cd ../two-pass-alpha-mask-workflow
cp ../../validation/outputs/synthetic/observation-white.png .
cp ../../validation/outputs/synthetic/observation-black.png .
node index.mjs

# Cleanup pipeline
cd ../cleanup-pipeline
cp ../../validation/outputs/synthetic/observation-white.png .
cp ../../validation/outputs/synthetic/observation-black.png .
node index.mjs

# Color decontamination
cd ../color-decontamination
cp ../../validation/outputs/synthetic/observation-white.png .
cp ../../validation/outputs/synthetic/observation-black.png .
node index.mjs

# Transparent border trimming
cd ../transparent-border-trimming
cp ../../validation/outputs/synthetic/observation-white.png .
cp ../../validation/outputs/synthetic/observation-black.png .
node index.mjs

# Full production workflow
cd ../full-production-workflow
cp ../../validation/outputs/synthetic/observation-white.png .
cp ../../validation/outputs/synthetic/observation-black.png .
node index.mjs
```

Each example has a `CLI equivalent` section in its README.

## Quick Reference: Flag Combinations

| Goal | Flags |
|------|-------|
| Auto backgrounds + trim | `--trim` |
| Explicit backgrounds | `--background-a 255,255,255 --background-b 0,0,0` |
| Validate backgrounds | `--validate-background --background-border-width 6 --background-threshold 0.1` |
| Remove noise | `--noise-removal 4 --noise-connectivity 4` |
| Smooth edges | `--median-filter 3` |
| Morphology | `--morphology-open disk,1 --morphology-closing disk,1` |
| Reduce halos | `--decontaminate-background 255,255,255 --decontaminate-strength 0.5 --decontaminate-distance 0.2` |
| Trim margins | `--trim` (or `--trim --trim-threshold 0.01`) |
| Verbose diagnostics | `--verbose` |
| Quiet (scripting) | `--quiet` |

## Troubleshooting Quick Guide

| Symptom | Try This |
|---------|----------|
| Gray/colored halo around edges | `--decontaminate-background` with correct background color |
| Speckles in transparent areas | `--threshold-low 0.01 --threshold-high 0.99 --noise-removal 4` |
| Jagged alpha edges | `--median-filter 3` |
| Thin gaps in foreground | `--morphology-closing disk,1` |
| Spurious thin protrusions | `--morphology-opening disk,1` |
| Excess transparent border | `--trim` |
| Trim cuts into anti-aliased edges | `--trim-threshold 0.01` (higher = more conservative) |
| Background detection unreliable | Use explicit `--background-a`/`--background-b` or `--background-strategy border-median` |
| Validation fails | Check declared colors match rendered backgrounds; increase `--background-threshold` |
| Output not deterministic | Ensure identical flags; check for filesystem non-determinism (timestamps) |

---

This cookbook covers the complete manual testing workflow. For detailed flag documentation, see `docs/cli.md`. For API usage, see `API.md` and the examples in `examples/`.