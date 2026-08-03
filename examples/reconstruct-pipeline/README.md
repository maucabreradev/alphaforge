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

## Background validation

AI-generated images often use background colors that differ slightly from the requested values. For example, a prompt asking for a black background may produce a dark gray background such as `[11,11,11]`, or a white background may become `[254,254,254]`. Feeding the requested colors into the reconstruction equations instead of the actual colors creates alpha errors and gray contamination.

The harness can compare your declared background colors against the colors measured from the image borders and fail early when they do not match.

### Enable validation

```bash
node reconstruct.mjs \
  render-white.png \
  render-black.png \
  output.png \
  --bgA 255,255,255 \
  --bgB 10,10,10 \
  --validate-background \
  --debug
```

When `--validate-background` is provided, the harness samples the border of each observation in linear RGB space and checks that the measured color is within the configured threshold of the declared color.

### Configure validation

```bash
node reconstruct.mjs \
  render-white.png \
  render-black.png \
  output.png \
  --bgA 255,255,255 \
  --bgB 10,10,10 \
  --validate-background \
  --background-border-width 4 \
  --background-threshold 0.05 \
  --debug
```

### Catching a mismatch

If you declare pure black but the image actually uses a dark gray background, validation fails before reconstruction:

```bash
node reconstruct.mjs \
  render-white.png \
  render-dark-gray.png \
  output.png \
  --bgA 255,255,255 \
  --bgB 0,0,0 \
  --validate-background
```

This produces a `BackgroundMismatchError` for the dark observation and explains that the declared color does not match the measured border color. To proceed, measure the actual background color from the image border and pass it with `--bgB`.

When `--validate-background` is omitted, the harness behaves exactly as before and runs reconstruction with the declared colors.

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
