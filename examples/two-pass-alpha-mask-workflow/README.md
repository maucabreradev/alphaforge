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

## Next steps

- `examples/automatic-background-analysis/` — one-pass background estimation
- `examples/cleanup-pipeline/` — refine the alpha channel after reconstruction
