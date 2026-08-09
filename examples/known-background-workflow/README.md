# Known Background Workflow

Explicitly declare and validate background colors before reconstruction.

## What it demonstrates

- Loading observations with `loadImage()`
- Validating dimensions with `assertImagesValid()`
- Validating declared background colors with `assertBackgroundColorsValid()`
- Running the pipeline only after validation succeeds

## Why it matters

AI-generated images often use background colors that differ slightly from the
requested prompt. For example, a prompt asking for a black background may produce
a dark gray such as `[11, 11, 11]`. Feeding the wrong color into the Porter-Duff
reconstruction equations creates alpha errors and gray contamination.

This example shows how to catch those mismatches early.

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

Place two observations in this directory and adjust the `declaredBackgroundA` and
`declaredBackgroundB` arrays in `index.mjs` to match your actual background colors.

## Run

```bash
cd examples/known-background-workflow
node index.mjs
```

## Expected result

If the declared colors match the image borders, a transparent `output.png` is
written. If they do not match, a `BackgroundMismatchError` is thrown with context
explaining the mismatch.

## CLI equivalent

```bash
alphaforge reconstruct \
  --input-a observation-a.png \
  --input-b observation-b.png \
  --output output.png \
  --background-a 255,255,255 \
  --background-b 0,0,0 \
  --validate-background \
  --background-border-width 6 \
  --background-threshold 0.1 \
  --trim
```

## Next steps

- `examples/automatic-background-analysis/` — estimate background colors when you are not sure of the exact values
- `validation/workflows/reconstruct-with-metrics.mjs` — manual QA workflow with debug outputs
