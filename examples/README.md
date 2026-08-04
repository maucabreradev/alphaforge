# AlphaForge Examples

This directory contains user-facing examples that demonstrate how to use the public AlphaForge API.

Each example is a small, runnable script that teaches one concept. They use only the public API exported from `alphaforge` (or `../../dist/index.js` when run inside this repository after building).

## Build requirement

Examples consume the compiled public API from `dist/`. Build the project first:

```bash
pnpm build
```

## Running an example

```bash
cd examples/basic-reconstruction
node index.mjs
```

## Examples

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

## Design rules

- Examples use only the public API.
- Examples do not parse CLI arguments.
- Examples do not generate metrics.
- Examples do not include debug workflows.
- Examples do not include synthetic asset generators.
- Examples are self-contained and easy to copy into a real project.

## Relationship to other directories

- `scripts/` — Internal utilities and synthetic asset generators.
- `validation/` — Manual QA workflows and real AI-generated test assets.
- `benchmarks/` — Deterministic quantitative quality benchmarks.
- `cli/` — The command-line interface (Milestone 9), built on the public API.

## Notes

- Example output files are gitignored.
- Each example directory contains its own README with a detailed explanation.
