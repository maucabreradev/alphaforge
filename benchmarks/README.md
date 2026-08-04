# Benchmarks

This directory contains quantitative quality benchmarks for AlphaForge.

## Status

**Phase 3.1 — Synthetic benchmark fixtures** is complete. Phase 1 (dataset
architecture and benchmark schema), Phase 2 (metric implementations), and
Phase 3.1 (synthetic fixture definitions and generators) are done. Phase 3.2
(runner metric integration, reports, and golden regression) is pending.

The benchmark framework lives in `benchmarks/` as a deterministic, top-level evaluation layer. It does not depend on the frozen core, internal `src/` modules, or the manual validation workflows.

## Directory structure

```
benchmarks/
  README.md
  datasets/
    synthetic.json      # Synthetic benchmark suite manifest (derived, do not edit)
    real.json           # Real asset benchmark suite manifest
  fixtures/
    synthetic/          # Fixture definitions (JSON, source of truth)
    generators/         # Deterministic fixture generation pipeline
    README.md           # Fixture definition schema and generation workflow
  metrics/
    types.mjs               # Shared benchmark metric contract
    alpha-accuracy.mjs      # Alpha accuracy metric
    edge-preservation.mjs   # Edge preservation metric
    halo-reduction.mjs      # Halo reduction metric
    background-estimation-error.mjs  # Background estimation error metric
    helpers/
      validate-inputs.mjs  # Input shape and range validation
      stats.mjs            # Sum, mean, and max
      alpha-errors.mjs     # Per-pixel alpha error computation
      edge-pixels.mjs      # 4-connected edge detection
      color-distance.mjs   # Linear RGB distance helpers
      normalize.mjs        # Score normalization from bounded errors
  runners/
    run.mjs             # Benchmark runner skeleton
  reconstruction/
    synthetic/          # Generated synthetic fixtures (gitignored)
    real/               # Real AI-generated assets (gitignored)
    expected/           # Generated ground truth images (gitignored)
  reports/
    # Generated benchmark reports (gitignored)
```

## Benchmark manifests

Benchmark suites are defined as JSON manifests in `benchmarks/datasets/`.

Each manifest contains:

- Suite metadata (`id`, `name`, `version`, `description`).
- An array of cases. Each case has:
  - `id`, `category`, `difficulty`, `enabled`.
  - `inputs`: paths to observation A and B, plus their known linear RGB backgrounds.
  - `expected`: optional ground-truth paths (for synthetic fixtures).
  - `qualitative`: true when no ground truth exists (for real assets).
  - `pipeline`: optional configuration for the runner.

Paths inside a manifest are relative to the manifest file.

## Running a benchmark suite

The runner is a plain Node.js module and can be executed directly:

```bash
node benchmarks/runners/run.mjs --suite benchmarks/datasets/synthetic.json
```

It is also designed to be imported and delegated to by the future CLI.

## Metrics

The benchmark metric contract lives in `benchmarks/metrics/types.mjs`. Every metric returns:

- `name`: metric identifier.
- `score`: normalized value in `[0, 1]`, where `1` is perfect.
- `applicable`: whether the metric could be computed for the case.
- `raw`: raw diagnostic values for inspection.

### Implemented metrics

- **Alpha accuracy** (`alpha-accuracy.mjs`) — `1 - MAE(actualAlpha, expectedAlpha)`.
- **Edge preservation** (`edge-preservation.mjs`) — `1 - MAE` over the ground-truth edge pixels.
- **Halo reduction** (`halo-reduction.mjs`) — `1 - mean` normalized linear RGB distance between actual and expected foreground over the ground-truth semi-transparent edge pixels.
- **Background estimation error** (`background-estimation-error.mjs`) — not applicable until a later phase supplies estimated background colors.

Edge and halo regions are always defined by the ground-truth expected alpha, never by the reconstructed alpha.

### Normalization policy

Every score is `1 - clamp(meanError / maxError, 0, 1)`, where `maxError` is
the exact mathematical bound of the error domain:

- alpha errors are bounded by `1` because alpha values live in `[0, 1]`;
- linear RGB Euclidean distances are bounded by `sqrt(3)`, the unit color
  cube diagonal, and are normalized by it before scoring.

No arbitrary scaling factors or calibration constants are used. When
`applicable` is `false`, the score is always `0` and `raw` is empty; consumers
must check `applicable` before interpreting a score.

Metrics throw explicit typed errors for malformed inputs. Malformed present
inputs are defects, not inapplicable cases.

### Helpers

Metrics share small pure helper modules under `metrics/helpers/` for input
validation, statistics, per-pixel alpha errors, edge detection, color
distance, and score normalization. They are deterministic, immutable, and
independent.

## Synthetic fixtures

Synthetic fixture definitions live in `benchmarks/fixtures/synthetic/` and are
the source of truth. The generators in `benchmarks/fixtures/generators/`
produce deterministic observations and ground truth in linear RGB using the
forward Porter-Duff "over" equation, encoding sRGB only at the PNG boundary.

The manifest `benchmarks/datasets/synthetic.json` is derived from the
definitions and must not be edited by hand. Regenerate it after changing a
definition:

```bash
pnpm build
node benchmarks/fixtures/generators/generate.mjs
```

PNG encoding quantizes the exact linear ground truth to 8-bit values; the
exact ground truth remains recoverable from the definitions and generator
code. See `benchmarks/fixtures/README.md` and ADR-019 for details.

## Relationship to other directories

- `validation/` — provides scenarios and real assets for qualitative benchmarks.
- `scripts/` — provides the legacy manual-validation synthetic asset generator; benchmark fixtures are generated by `benchmarks/fixtures/generators/`.
- `tests/` — contains automated pass/fail tests for the benchmark framework, including metric unit tests and fixture generation tests under `tests/benchmarks/`.
- `benchmarks/` — produces quantitative quality scores and comparison reports.

## Notes

- `benchmarks/reconstruction/synthetic/`, `benchmarks/reconstruction/real/`, and `benchmarks/reconstruction/expected/` are gitignored.
- Real AI-generated assets should not be committed.
- Reports are generated on demand and should not be committed.
- Dataset manifests, metric contracts, metric helpers, metric implementations, fixture definitions, generators, and the runner skeleton are committed.
