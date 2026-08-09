# Cleanup Pipeline

Configure the optional cleanup stage inside the reconstruction pipeline.

## What it demonstrates

- Passing a `cleanup` configuration to `reconstructPipeline()`
- Alpha thresholding
- Connected-component noise removal
- Alpha median filtering
- Morphological opening and closing

## Why it matters

Reconstruction from real AI-generated images can produce small alpha artifacts,
noisy edges, or isolated speckles. Cleanup applies deterministic, optional
refinements to the alpha channel without inventing new information.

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
cd examples/cleanup-pipeline
node index.mjs
```

## Expected result

A transparent `output.png` with small artifacts removed and alpha edges slightly
smoothed. The exact effect depends on the input images.

## CLI equivalent

```bash
alphaforge reconstruct \
  --input-a observation-a.png \
  --input-b observation-b.png \
  --output output.png \
  --background-a 255,255,255 \
  --background-b 0,0,0 \
  --threshold-low 0.01 --threshold-high 0.99 \
  --noise-removal 4 \
  --median-filter 3 \
  --morphology-open disk,1 --morphology-closing disk,1 \
  --trim \
  --verbose
```

## Cleanup order

The pipeline applies cleanup stages in this order:

1. Alpha thresholding
2. Noise removal
3. Alpha median filter
4. Morphological cleanup
5. Color decontamination (if the foreground is present)

## Next steps

- `examples/color-decontamination/` — remove background color spill from edges
- `examples/transparent-border-trimming/` — crop unused transparent margins
