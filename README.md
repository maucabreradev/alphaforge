# AlphaForge

Deterministic post-processing for AI-generated production assets.

## About

AlphaForge transforms AI-generated images into production-ready digital assets using mathematically correct, deterministic algorithms. It does not generate images, and it does not rely on machine learning inference.

### What problem does AlphaForge solve?

Modern AI image models can create extraordinary artwork, but they typically output flat images without transparency. Professional production pipelines (games, UI, automation, publishing) require assets with clean alpha channels.

AlphaForge reconstructs the alpha channel and foreground color from **two observations** of the same asset rendered against **different known backgrounds**. This uses the Porter-Duff compositing equations — a mathematically exact model — to recover transparency without guessing, chroma-keying, or machine learning segmentation.

### Why two observations?

A single observation against one background cannot distinguish between:
- a semi-transparent foreground pixel
- a fully opaque foreground pixel that happens to match the background color

With two observations against **different** backgrounds (e.g., white and black), the system has two equations with two unknowns (alpha and foreground color), making the reconstruction mathematically determined.

### What is an "observation"?

An observation is a render of your asset against a solid, known background color. You provide two such renders:
- Observation A: asset rendered over background A (e.g., pure white `#FFFFFF`)
- Observation B: asset rendered over background B (e.g., pure black `#000000`)

Both observations must have identical dimensions and represent the same asset pose/composition.

### What AlphaForge reconstructs

1. **Alpha channel** — scalar transparency values in `[0, 1]`
2. **Foreground color** — linear RGB color values in `[0, 1]`
3. **Optional cleanup** — deterministic refinement of the alpha channel (thresholding, noise removal, median filtering, morphology)
4. **Optional color decontamination** — removes background color spill from semi-transparent edges
5. **Optional transparent-border trimming** — crops unused transparent margins
6. **Final output** — transparent PNG (RGBA8)

## Current Status

AlphaForge Core is **frozen** as of v0.9.0. The deterministic reconstruction pipeline (image loading, validation, linear RGB conversion, Porter-Duff alpha reconstruction, symmetric foreground reconstruction, optional cleanup, PNG export) and the public API are frozen.

### Version Distinction

| Version | Status | Contains |
|---------|--------|----------|
| **v0.9.0** (npm) | Published release | Core reconstruction, validation, cleanup (threshold, noise, morphology), PNG export, background validation |
| **develop** (this branch) | Current development | All v0.9.0 features + Refinement layer (background analysis), alpha median filter, color decontamination, transparent border trimming, CLI, benchmark framework |
| **v1.0.0** | Future | Release candidate, cross-platform validation, performance validation |

> **Important:** Features documented here (Refinement, CLI, Trim, Benchmarks) are in `develop` but **not** in the published v0.9.0 npm package. They will be part of the next release.

## Installation

### As a library (npm)

```bash
npm install alphaforge
# or
pnpm add alphaforge
```

### From source (development)

```bash
git clone https://github.com/maucabreradev/alphaforge.git
cd alphaforge
pnpm install
pnpm build
pnpm build:cli   # builds the CLI binary
```

## Quick Test (Generate Synthetic Observations)

If you don't have your own observations yet, generate synthetic test assets:

```bash
pnpm build
node scripts/generate-synthetic-assets.mjs
# Assets written to validation/outputs/synthetic/
```

Then run a quick reconstruction:

```bash
alphaforge reconstruct \
  --input-a validation/outputs/synthetic/observation-white.png \
  --input-b validation/outputs/synthetic/observation-black.png \
  --output test-output.png \
  --trim
```

## Usage

### Library (TypeScript)

```ts
import { reconstructPipeline, analyzeBackground, loadImage, exportPng } from "alphaforge";

// Minimal reconstruction with known backgrounds
const { alpha, foreground } = await reconstructPipeline({
  observationAPath: "./render-white.png",
  observationBPath: "./render-black.png",
  backgroundA: [1, 1, 1],  // linear RGB white
  backgroundB: [0, 0, 0],  // linear RGB black
});

await exportPng({ alpha, foreground, path: "./output.png" });
```

### Optional background analysis

Estimate backgrounds from image borders when exact values are unknown:

```ts
const imageA = await loadImage("./render-white.png");
const imageB = await loadImage("./render-black.png");

const analysisA = analyzeBackground(imageA);
const analysisB = analyzeBackground(imageB);

if (analysisA.isReliable && analysisB.isReliable) {
  const { alpha, foreground } = await reconstructPipeline({
    observationAPath: "./render-white.png",
    observationBPath: "./render-black.png",
    backgroundA: analysisA.background,
    backgroundB: analysisB.background,
  });
  await exportPng({ alpha, foreground, path: "./output.png" });
}
```

### Optional cleanup and trim

```ts
const { alpha, foreground, crop } = await reconstructPipeline({
  observationAPath: "./render-white.png",
  observationBPath: "./render-black.png",
  backgroundA: [1, 1, 1],
  backgroundB: [0, 0, 0],
  cleanup: {
    threshold: { alphaLow: 0.01, alphaHigh: 0.99 },
    noiseRemoval: { maxArtifactSize: 4, connectivity: 4 },
    alphaMedianFilter: { windowSize: 3 },
    morphology: { opening: { shape: "disk", radius: 1 }, closing: { shape: "disk", radius: 1 } },
    colorDecontamination: { background: [1, 1, 1], strength: 0.5, distanceThreshold: 0.2 },
  },
  trim: { alphaThreshold: 0.001 },
});

console.log(crop); // { x, y, width, height }
```

### Command Line Interface

```bash
# Minimal reconstruction with auto-detected backgrounds
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png

# With explicit backgrounds, cleanup, and trim
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png \
  --background-a 255,255,255 \
  --background-b 0,0,0 \
  --threshold-low 0.01 --threshold-high 0.99 \
  --noise-removal 4 \
  --median-filter 3 \
  --trim

# Background analysis only
alphaforge analyze --input render-white.png
```

See `docs/cli.md` for the full command reference, flag documentation, recipes, and troubleshooting.

### Supported Input Formats

AlphaForge uses **Sharp** for image loading. Supported input formats include:

- **PNG** (recommended — lossless, preserves quality)
- **JPEG** / **JPG** (lossy — compression artifacts may affect reconstruction quality)
- **WebP** (lossless or lossy)
- **TIFF**
- **GIF**
- **AVIF**
- **HEIF**
- **RAW** (camera formats)
- **SVG** (via librsvg, where available)

**Important notes:**
- Input images do **not** need an alpha channel. The loader ensures an alpha channel (opaque by default for RGB inputs).
- Both observations **must have identical dimensions**.
- Output is always **PNG (RGBA8)**.
- For best results with JPEG, use high quality (low compression) to minimize artifacts that can interfere with the Porter-Duff equations.

## Examples

The `examples/` directory contains small, runnable examples demonstrating the public API.

| Example | Concept |
|---------|---------|
| `basic-reconstruction/` | Minimal two-observation pipeline |
| `known-background-workflow/` | Explicit background declaration and validation |
| `automatic-background-analysis/` | Estimate background colors from image borders |
| `two-pass-alpha-mask-workflow/` | Refine background analysis with an alpha mask |
| `cleanup-pipeline/` | Configure alpha cleanup stages |
| `color-decontamination/` | Remove background spill from edges |
| `transparent-border-trimming/` | Crop transparent margins |
| `full-production-workflow/` | Combine analysis, cleanup, trim, and export |

Each example includes a `CLI equivalent` section showing the corresponding `alphaforge` command.

Build and run an example:

```bash
pnpm build
cd examples/basic-reconstruction
node index.mjs
```

## Validation and Benchmarks

- `validation/` — manual QA workflows and real AI-generated asset scenarios for human inspection. See `validation/README.md`.
- `benchmarks/` — deterministic quantitative quality benchmarks: synthetic fixtures, metrics, golden regression, performance baselines. See `benchmarks/README.md` and `docs/benchmarks.md`.
- `docs/manual-testing.md` — practical troubleshooting cookbook for manual evaluation.

## Project Documentation

For a full overview of the project, architecture, public API, accepted decisions, and formal specifications, see `PROJECT.md`.

Key documents:

- `PROJECT.md` — vision, mission, scope, goals, and documentation map.
- `CONSTITUTION.md` — long-term project principles.
- `ARCHITECTURE.md` — system architecture and module responsibilities.
- `API.md` — canonical registry of the public API.
- `ADR.md` — architecture decision records.
- `TASKS.md` — roadmap and milestones.
- `CHANGELOG.md` — project history.
- `docs/cli.md` — command-line interface reference, recipes, troubleshooting.
- `docs/manual-testing.md` — manual testing cookbook.
- `docs/specifications/` — normative technical specifications.
- `docs/benchmarks.md` — benchmark framework specification.

## Development

This project uses [pnpm](https://pnpm.io), Node.js 20+, and TypeScript.

### Setup

```bash
pnpm install
```

### Available Scripts

| Script | Description |
|--------|-------------|
| `pnpm run build` | Compile TypeScript to `dist/` |
| `pnpm run build:cli` | Compile the CLI to `cli/dist/` |
| `pnpm run typecheck` | Run TypeScript type checking |
| `pnpm run typecheck:cli` | Type-check the CLI sources |
| `pnpm run test` | Run tests |
| `pnpm run lint` | Run ESLint |
| `pnpm run format:check` | Check Prettier formatting |
| `pnpm run benchmark:test` | Run benchmarks + golden regression (CI gate) |
| `pnpm run benchmark:perf` | Run performance baseline (local only) |

### Workflow

- `main` — production-ready state.
- `develop` — integration branch for features.
- `feature/*` and `fix/*` — short-lived work branches.

Branches are squash merged into `develop`. Releases are prepared by merging `develop` into `main`.

### Contributing

Contributions should follow the principles in `CONSTITUTION.md`, architecture in `ARCHITECTURE.md`, public API contract in `API.md`, decisions in `ADR.md`, and guidelines in `CLAUDE.md`.

### Testing Philosophy

AlphaForge combines unit testing, integration testing, and property-based testing to verify deterministic behavior and mathematical correctness.

## Maturity

AlphaForge is pre-1.0. The Core mathematical engine and public API are frozen as of v0.9.0. Necessary corrections to demonstrable defects may still occur under the 0.x line, but the reconstruction pipeline will not change for visual preference or convenience.

Future improvements (e.g., edge-aware refinement) will be implemented as optional layers outside the core engine.

## Limitations

- **Optional background analysis.** `analyzeBackground()` estimates background colors from borders, but the caller must check `isReliable` before trusting the estimate.
- **Optional refinement features.** Cleanup, color decontamination, and transparent border trimming are optional, composable layers outside the frozen core. Edge refinement and advanced benchmarks are planned for future milestones.
- **Manual validation required for real assets.** Automated tests verify correctness on synthetic inputs; real AI-generated images should be evaluated through `validation/` workflows.

## Maintainer

Maintained by **Mauricio Cabrera**.

- Website: [https://maucabrera.dev](https://maucabrera.dev)
- GitHub: [https://github.com/maucabreradev](https://github.com/maucabreradev)
- Email: [hello@maucabrera.dev](mailto:hello@maucabrera.dev)

## License

[MIT](LICENSE)