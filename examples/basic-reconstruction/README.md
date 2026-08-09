# Basic Reconstruction

The simplest AlphaForge workflow.

## What it demonstrates

- Loading two observations with `reconstructPipeline()`
- Declaring the two background colors
- Exporting a transparent PNG with `exportPng()`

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

Place two observations of the same foreground over different backgrounds in this directory. The default example expects a white background for `observation-a.png` and a black background for `observation-b.png`.

## Run

```bash
cd examples/basic-reconstruction
node index.mjs
```

## Expected result

A transparent `output.png` containing the reconstructed foreground.

## CLI equivalent

```bash
alphaforge reconstruct \
  --input-a observation-a.png \
  --input-b observation-b.png \
  --output output.png \
  --background-a 255,255,255 \
  --background-b 0,0,0 \
  --trim
```

## Next steps

- `examples/automatic-background-analysis/` — estimate background colors instead of declaring them
- `examples/cleanup-pipeline/` — refine noisy reconstruction results
