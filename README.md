# AlphaForge

Deterministic post-processing for AI-generated production assets.

## About

AlphaForge transforms AI-generated images into production-ready digital assets using mathematically correct, deterministic algorithms. It does not generate images, and it does not rely on machine learning inference.

## Current Status

AlphaForge Core is **frozen**. The deterministic reconstruction pipeline is implemented and tested, the public API is declared stable, and future visual improvements will be implemented as optional, composable refinement layers outside the core engine.

## Installation

```bash
npm install alphaforge
```

## Usage

### Reconstruction pipeline

```ts
import { reconstructPipeline } from "alphaforge";

const { alpha, foreground } = await reconstructPipeline({
  observationAPath: "./render-white.png",
  observationBPath: "./render-black.png",
  backgroundA: [1, 1, 1],
  backgroundB: [0, 0, 0],
});
```

### Optional background analysis

AlphaForge can estimate the background color from the image border before reconstruction. The estimate is optional and must be checked for reliability.

```ts
import { loadImage, analyzeBackground, reconstructPipeline } from "alphaforge";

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
} else {
  // Fallback: use declared colors, retry the capture, or prompt the user.
}
```

### Optional transparent-border trimming

After reconstruction, you can remove unused transparent margins from the output.

```ts
import { reconstructPipeline } from "alphaforge";

const { alpha, foreground, crop } = await reconstructPipeline({
  observationAPath: "./render-white.png",
  observationBPath: "./render-black.png",
  backgroundA: [1, 1, 1],
  backgroundB: [0, 0, 0],
  trim: {},
});

console.log(crop); // { x, y, width, height }
```

Only the symbols exported from the package root are public. Internal modules are not covered by the stability contract.

## Examples

The `examples/` directory contains small, runnable examples that demonstrate how to use the public API. Each example focuses on one concept.

| Example                          | Concept                                        |
| -------------------------------- | ---------------------------------------------- |
| `basic-reconstruction/`          | Minimal two-observation pipeline               |
| `known-background-workflow/`     | Explicit background declaration and validation |
| `automatic-background-analysis/` | Estimate background colors from image borders  |
| `two-pass-alpha-mask-workflow/`  | Refine background analysis with an alpha mask  |
| `cleanup-pipeline/`              | Configure alpha cleanup                        |
| `color-decontamination/`         | Remove background spill from edges             |
| `transparent-border-trimming/`   | Crop transparent margins                       |
| `full-production-workflow/`      | Combine analysis, cleanup, trim, and export    |

Build the project and run an example:

```bash
pnpm build
cd examples/basic-reconstruction
node index.mjs
```

## Validation and Benchmarks

- `validation/` contains manual QA workflows and real AI-generated asset scenarios for human inspection.
- `benchmarks/` contains deterministic quantitative quality benchmarks: synthetic fixture generation, metric implementations, benchmark execution, deterministic reports, and golden regression for detecting quality regressions.

See `validation/README.md` and `benchmarks/README.md` for details.

## Project Documentation

For a full overview of the project, architecture, public API, accepted decisions, and formal specifications, see `PROJECT.md`. It is the source of truth for the documentation map.

Key documents:

- `PROJECT.md` — vision, mission, scope, goals, and documentation map.
- `CONSTITUTION.md` — long-term project principles.
- `ARCHITECTURE.md` — system architecture and module responsibilities.
- `API.md` — canonical registry of the public API.
- `ADR.md` — architecture decision records.
- `TASKS.md` — roadmap and milestones.
- `CHANGELOG.md` — project history.
- `docs/specifications/` — normative technical specifications for the reconstruction pipeline.

## Development

This project uses [pnpm](https://pnpm.io), Node.js 20+, and TypeScript.

### Setup

```bash
pnpm install
```

### Available Scripts

| Script                  | Description                   |
| ----------------------- | ----------------------------- |
| `pnpm run build`        | Compile TypeScript to `dist/` |
| `pnpm run typecheck`    | Run TypeScript type checking  |
| `pnpm run test`         | Run tests                     |
| `pnpm run lint`         | Run ESLint                    |
| `pnpm run format:check` | Check Prettier formatting     |

### Workflow

This repository uses the following branching strategy:

- `main` — production-ready state.
- `develop` — integration branch for features.
- `feature/*` and `fix/*` — short-lived work branches.

Branches are squash merged into `develop`. Releases are prepared by merging `develop` into `main`.

### Contributing

Contributions should follow the principles defined in `CONSTITUTION.md`, the architecture in `ARCHITECTURE.md`, the public API contract in `API.md`, the accepted decisions in `ADR.md`, and the development guidelines in `CLAUDE.md`.

### Testing Philosophy

AlphaForge combines unit testing, integration testing, and property-based testing to verify deterministic behavior and mathematical correctness.

## Maturity

AlphaForge is pre-1.0. The Core mathematical engine and the public API are frozen as of v0.9.0. Necessary corrections to demonstrable defects may still occur under the 0.x line, but the reconstruction pipeline will not change for visual preference or convenience.

Future improvements, including CLI support and edge-aware refinement, will be implemented as optional layers outside the core engine.

## Limitations

- **No CLI yet.** The current release is a TypeScript library only. A CLI is planned for Milestone 9.
- **Optional background analysis.** `analyzeBackground()` can estimate background colors from image borders, but the caller must check `isReliable` and decide whether to use the estimate.
- **Optional refinement features.** Cleanup, color decontamination, and transparent border trimming are implemented as optional, composable layers outside the frozen core. Edge refinement and advanced benchmarks are planned for future milestones.
- **Manual validation is required for real assets.** Automated tests verify correctness on synthetic inputs; real AI-generated images should be evaluated through the workflows in `validation/`.

## Maintainer

Maintained by **Mauricio Cabrera**.

- Website: [https://maucabrera.dev](https://maucabrera.dev)
- GitHub: [https://github.com/maucabreradev](https://github.com/maucabreradev)
- Email: [hello@maucabrera.dev](mailto:hello@maucabrera.dev)

## License

[MIT](LICENSE)
