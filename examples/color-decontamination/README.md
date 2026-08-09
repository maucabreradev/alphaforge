# Color Decontamination

Remove background color spill from semi-transparent foreground edges.

## What it demonstrates

- Enabling `colorDecontamination` in the `cleanup` stage of `reconstructPipeline()`
- Passing the two background colors to the decontamination stage
- Configuring `strength` and `distanceThreshold`

## Why it matters

Even with correct background colors, real AI-generated images can leave a faint
color halo around the foreground. The color decontamination stage subtracts the
background tint from semi-transparent pixels, preserving real foreground colors
that are far from the background.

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
cd examples/color-decontamination
node index.mjs
```

## Expected result

A transparent `output.png` with reduced background color spill around edges. The
effect is most visible on hair, fur, glows, and soft anti-aliased boundaries.

## CLI equivalent

```bash
alphaforge reconstruct \
  --input-a observation-a.png \
  --input-b observation-b.png \
  --output output.png \
  --background-a 255,255,255 \
  --background-b 0,0,0 \
  --decontaminate-background 255,255,255 \
  --decontaminate-strength 0.5 \
  --decontaminate-distance 0.2 \
  --trim \
  --verbose
```

## Parameters

- `strength` — how aggressively to remove the background tint (default: 0.5)
- `distanceThreshold` — how far a foreground color must be from the background
  before it is considered safe and left untouched (default: 0.2)

## Next steps

- `examples/cleanup-pipeline/` — combine decontamination with alpha cleanup
- `validation/scenarios/glow-effects/` — validate glow and particle edges
- `validation/scenarios/hair-fur-details/` — validate hair and fur
