# Two-Pass Alpha Mask Workflow

Refine background estimates by excluding foreground pixels from the border analysis.

## What it demonstrates

- Initial alpha reconstruction with `reconstructAlpha()` and `reconstructForeground()`
- Using the reconstructed alpha as a mask for `analyzeBackground({ alphaMask })`
- Re-running the full pipeline with refined background estimates

## Why it matters

When the foreground touches the image border or the border contains contamination,
`analyzeBackground()` may include foreground pixels in its estimate. The
`alphaMask` option tells the analyzer to ignore pixels that are likely foreground,
producing a more accurate background estimate.

## Files

- `index.mjs` — the runnable example
- `observation-a.png` — your first observation (not included)
- `observation-b.png` — your second observation (not included)
- `output.png` — generated transparent PNG (gitignored)

## Before running

Build the project:

```bash
pnpm build
```

Place two observations in this directory. The example works best when the
foreground is close to or touches the image border.

## Run

```bash
cd examples/two-pass-alpha-mask-workflow
node index.mjs
```

## Expected result

The example prints the refined background colors and confidence scores. If both
are reliable, it writes a transparent `output.png`.

## CLI equivalent

This example demonstrates a two-pass library workflow using `alphaMask` which is not directly exposed as a single CLI command. The equivalent CLI workflow:

```bash
# Pass 1: Auto-detect backgrounds
alphaforge reconstruct \
  --input-a observation-a.png \
  --input-b observation-b.png \
  --output pass1.png \
  --background-strategy border-mean \
  --trim

# Pass 2: Use explicit backgrounds from Pass 1 analysis (manual step)
# Note: CLI does not expose alphaMask; use library for two-pass workflow
alphaforge analyze --input observation-a.png --verbose
alphaforge analyze --input observation-b.png --verbose

# Then reconstruct with refined backgrounds from analysis
alphaforge reconstruct \
  --input-a observation-a.png \
  --input-b observation-b.png \
  --output output.png \
  --background-a <refined-r,g,b> \
  --background-b <refined-r,g,b> \
  --trim
```

## Next steps

- `examples/automatic-background-analysis/` — one-pass background estimation
- `examples/cleanup-pipeline/` — refine the alpha channel after reconstruction
