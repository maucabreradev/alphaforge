# AlphaForge Reconstruction Pipeline Validation

This directory contains an **experimental** validation harness for the complete AlphaForge reconstruction pipeline. It is not a production CLI and does not add new functionality to the library.

The harness validates the pipeline from raw observations to a transparent PNG output:

```
observation A
observation B
    ↓
loadImage()
    ↓
assertImagesValid()
    ↓
srgbToLinear()
    ↓
reconstructAlpha()
    ↓
reconstructForeground()
    ↓
cleanup() (optional)
    ↓
exportPng()
    ↓
transparent RGBA8 PNG
```

## Build requirement

The validation workflow consumes the compiled public API from `dist/`. Build the project before running any validation script:

```bash
pnpm build
```

Do not run the scripts against the TypeScript source directly; they import from `../../dist/index.js`.

## Synthetic validation

`generate-synthetic.mjs` creates controlled test assets:

- `original-reference.png` — the ground-truth foreground with alpha.
- `observation-white.png` — the same foreground composited over white.
- `observation-black.png` — the same foreground composited over black.

The foreground is composited in **linear RGB** so the reconstruction has a mathematically correct ground truth.

### Generate the assets

```bash
cd examples/reconstruct-pipeline
node generate-synthetic.mjs
```

### Reconstruct and validate

```bash
node reconstruct.mjs \
  observation-white.png \
  observation-black.png \
  output.png \
  --reference original-reference.png \
  --debug
```

With `--reference`, the runner prints quantitative alpha reconstruction metrics:

- Mean absolute error (MAE)
- Maximum error
- Percentage of pixels above error thresholds (1/255, 2/255, 5/255)

With `--debug`, the runner writes additional diagnostic PNGs:

- `output.debug-alpha-matte.png`
- `output.debug-foreground.png`

## Real image validation

You can also validate AlphaForge with your own AI-generated assets.

### Required inputs

1. Two images of the **same foreground** rendered against **two different, known background colors**.
2. The sRGB values of the two background colors.

### Recommended capture conditions

- Use a solid white background for one render and a solid near-black background for the other.
- Keep lighting, camera, and object pose identical between the two renders.
- Ensure backgrounds are uniform; avoid shadows, reflections, or background-dependent color effects.
- Export both images at the same pixel dimensions and without extra compression artifacts.

### Run the validation

```bash
node reconstruct.mjs \
  render-white.png \
  render-black.png \
  output.png \
  --bgA 255,255,255 \
  --bgB 10,10,10 \
  --debug
```

Adjust `--bgA` and `--bgB` to match the exact sRGB values of your backgrounds.

### Optional cleanup

```bash
node reconstruct.mjs \
  render-white.png \
  render-black.png \
  output.png \
  --bgA 255,255,255 \
  --bgB 10,10,10 \
  --threshold-low 0.01 \
  --threshold-high 0.99 \
  --noise-removal 3 \
  --debug
```

Use cleanup only when the output shows noise or small artifacts that are not part of the intended foreground.

## Expected results

### Synthetic case

- Background regions should become fully transparent.
- Opaque foreground regions should remain opaque.
- Semi-transparent edges should preserve smooth gradients.
- Quantitative metrics should be very small (MAE close to zero), limited mainly by 8-bit quantization.

### Real case

- Background regions should become transparent.
- Foreground edges should remain anti-aliased.
- Color contamination from the background should be removed.
- Perfect recovery is not expected if the input does not match the linear compositing model or if backgrounds are not perfectly uniform.

## What to inspect

Open the output PNG in an image viewer that supports transparency or in a tool like GIMP. Check:

1. **Transparency correctness** — background areas are transparent, not gray or colored.
2. **Color correctness** — the foreground shows its original color without obvious background tint.
3. **Edge quality** — difficult regions (hair, leaves, thin structures, semi-transparent areas) retain detail.
4. **Cleanup behavior** — noise removal and morphology do not eat into real foreground edges.

## Limitations

- AlphaForge requires **two controlled observations** with known backgrounds. It is not a single-image background remover.
- The reconstruction assumes the foreground and background are combined with the Porter-Duff "over" operator in linear RGB.
- Real assets with reflections, translucency, shadows, or background-dependent lighting effects may not reconstruct perfectly.
- Geometry must be pixel-aligned between the two observations.
- Background colors must be substantially different in at least one channel.

## Scope

This validation harness is intentionally isolated in `examples/reconstruct-pipeline/`. It does not modify `src/`, the public API, ADRs, architecture documentation, or milestone tracking.
