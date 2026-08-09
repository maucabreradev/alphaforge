# Full Production Workflow

Combine automatic background analysis, cleanup, color decontamination, and transparent border trimming.

## What it demonstrates

- `analyzeBackground()` with reliability checks
- `reconstructPipeline()` with cleanup configuration
- `colorDecontamination` for halo reduction
- `trim` for transparent border removal
- `exportPng()` for final output

## Why it matters

This is the most complete user-facing workflow. It shows how the individual
AlphaForge stages compose into a real production pipeline that turns a pair of
AI-generated observations into a clean, trimmed, production-ready PNG asset.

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
cd examples/full-production-workflow
node index.mjs
```

## Expected result

A transparent `output.png` that has been cleaned, decontaminated, and trimmed to
the smallest bounding box containing visible pixels.

## CLI equivalent

```bash
alphaforge reconstruct \
  --input-a observation-a.png \
  --input-b observation-b.png \
  --output output.png \
  --background-strategy border-mean \
  --threshold-low 0.01 --threshold-high 0.99 \
  --noise-removal 4 \
  --median-filter 3 \
  --morphology-open disk,1 --morphology-closing disk,1 \
  --decontaminate-background 255,255,255 \
  --decontaminate-strength 0.5 --decontaminate-distance 0.2 \
  --trim \
  --verbose
```

## Next steps

- `examples/automatic-background-analysis/` — learn background analysis in isolation
- `examples/cleanup-pipeline/` — learn cleanup options in isolation
- `examples/transparent-border-trimming/` — learn trimming in isolation
- `validation/workflows/reconstruct-with-metrics.mjs` — manual QA with metrics and debug outputs
- `benchmarks/` — quantitative quality benchmarks (Milestone 8.9, complete)
