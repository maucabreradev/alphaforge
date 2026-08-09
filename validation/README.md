# Validation

This directory contains manual validation workflows and real-world test assets for AlphaForge.

Validation is **not** automated testing. It is the process of inspecting AlphaForge's output on real or synthetic AI-generated assets to evaluate visual quality, catch regressions, and guide future development.

## Purpose

- Provide reproducible manual QA workflows for contributors.
- Store real AI-generated asset categories for human inspection.
- Generate comparison reports and debug artifacts that help reviewers judge quality.
- Feed the benchmark framework (Milestone 8.9, complete) with fixtures and scenarios.

## Structure

```
validation/
  README.md
  workflows/          # Reproducible manual QA scripts
  scenarios/          # Real AI-generated asset categories
  outputs/            # Generated artifacts (gitignored)
```

## Workflows

- `workflows/reconstruct-with-metrics.mjs` — Run the full reconstruction pipeline on a pair of observations, export a transparent PNG, generate debug alpha/foreground images, and compare against a reference image if available.

## Scenarios

Each scenario directory is a placeholder for a real AI-generated asset category:

- `character-assets/`
- `object-assets/`
- `icon-assets/`
- `ui-assets/`
- `glow-effects/`
- `hair-fur-details/`
- `semi-transparent-edges/`
- `difficult-backgrounds/`

These directories are intentionally empty. Contributors populate them with real images during manual validation sessions. The images are not committed to the repository.

## Outputs

All generated artifacts (PNGs, metrics, reports) are written to `validation/outputs/` and are gitignored.

## Usage

Build the project first:

```bash
pnpm build
```

Generate synthetic test assets:

```bash
node scripts/generate-synthetic-assets.mjs
```

Run a manual validation workflow:

```bash
node validation/workflows/reconstruct-with-metrics.mjs \
  validation/outputs/synthetic/observation-white.png \
  validation/outputs/synthetic/observation-black.png \
  validation/outputs/synthetic/result.png \
  --reference validation/outputs/synthetic/original-reference.png \
  --debug
```

## Design rules

- Validation workflows may import from `dist/index.js` (compiled public API).
- Validation workflows may use `sharp` or Node.js filesystem APIs directly.
- Validation workflows must not import from `src/` internal modules.
- Validation workflows must not modify the public API or the frozen reconstruction core.
- Real AI-generated assets must not be committed to the repository.

## Relationship to automated tests

- `tests/` contains deterministic, automated unit and integration tests.
- `validation/` contains human-in-the-loop workflows that cannot be reduced to a pass/fail assertion.
- When a manual validation case reveals a reproducible bug, it should be converted into an automated test in `tests/`.

## Relationship to benchmarks

- `validation/` provides the scenarios and fixtures that `benchmarks/` will measure in Milestone 8.9.
- `benchmarks/` provides quantitative metrics and dashboards; `validation/` focuses on human inspection and qualitative assessment.
