# Transparent Border Trimming

Remove unused transparent margins from the reconstructed output.

## What it demonstrates

- Passing a `trim` configuration to `reconstructPipeline()`
- Receiving the crop rectangle in the result
- Exporting the cropped image

## Why it matters

AI-generated observations often include large background margins. Transparent
border trimming computes the smallest integer-pixel rectangle that contains every
visible pixel, reducing file size and making the asset ready for production use.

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

Place two observations in this directory.

## Run

```bash
cd examples/transparent-border-trimming
node index.mjs
```

## Expected result

A transparent `output.png` cropped to the tightest bounding box around visible
pixels. The console prints the crop rectangle.

## Parameters

- `alphaThreshold` — pixels with alpha strictly greater than this value are
  considered visible (default: 0.001)

## Next steps

- `examples/full-production-workflow/` — combine trimming with cleanup and background analysis
- `validation/workflows/reconstruct-with-metrics.mjs` — manual QA with debug outputs
