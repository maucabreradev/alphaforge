# Automatic Background Analysis

Estimate background colors from the image borders.

## What it demonstrates

- Loading observations with `loadImage()`
- Estimating background colors with `analyzeBackground()`
- Checking the reliability score and concerns before trusting the estimate
- Passing the estimated colors into `reconstructPipeline()`

## Why it matters

AI-generated images may not use exactly the colors you requested. When you are
unsure of the exact background values, `analyzeBackground()` can measure them
from the image borders. The function returns a confidence score and a reliability
flag so you can decide whether to trust the estimate.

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

Place two observations in this directory. The example works best when each image
has a uniform background around the edges.

## Run

```bash
cd examples/automatic-background-analysis
node index.mjs
```

## Expected result

The example prints the measured background colors and confidence scores. If both
are reliable, it writes a transparent `output.png`. If not, it prints the concerns
and exits without running reconstruction.

## CLI equivalent

```bash
# Analyze backgrounds first
alphaforge analyze --input observation-a.png --verbose
alphaforge analyze --input observation-b.png --verbose

# Reconstruct with auto-detected backgrounds
alphaforge reconstruct \
  --input-a observation-a.png \
  --input-b observation-b.png \
  --output output.png \
  --background-strategy border-mean \
  --trim
```

## Next steps

- `examples/two-pass-alpha-mask-workflow/` — refine the background estimate by excluding foreground pixels
- `examples/known-background-workflow/` — validate declared colors instead of estimating them
