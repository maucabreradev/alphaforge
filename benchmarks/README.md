# Benchmarks

This directory contains quantitative quality benchmarks for AlphaForge.

## Status

**Phase 1 — Dataset architecture and benchmark schema** is complete.

The benchmark framework lives in `benchmarks/` as a deterministic, top-level evaluation layer. It does not depend on the frozen core, internal `src/` modules, or the manual validation workflows.

## Directory structure

```
benchmarks/
  README.md
  datasets/
    synthetic.json      # Synthetic benchmark suite manifest
    real.json           # Real asset benchmark suite manifest
  metrics/
    types.mjs           # Shared benchmark metric contract
    edge-preservation.mjs        # (future)
    halo-reduction.mjs           # (future)
    alpha-accuracy.mjs           # (future)
    background-estimation-error.mjs  # (future)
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

Concrete metrics will be implemented in future phases.

## Planned metrics

- **Edge preservation** — measure how well fine details are retained.
- **Halo reduction** — measure background color spill near foreground edges.
- **Alpha accuracy** — compare reconstructed alpha against a known reference.
- **Background estimation error** — measure how close `analyzeBackground()` is to the true background.

## Relationship to other directories

- `validation/` — provides scenarios and real assets for qualitative benchmarks.
- `scripts/` — will generate synthetic benchmark fixtures.
- `tests/` — contains automated pass/fail tests for the benchmark framework.
- `benchmarks/` — produces quantitative quality scores and comparison reports.

## Notes

- `benchmarks/reconstruction/synthetic/`, `benchmarks/reconstruction/real/`, and `benchmarks/reconstruction/expected/` are gitignored.
- Real AI-generated assets should not be committed.
- Reports are generated on demand and should not be committed.
- Dataset manifests, metric contracts, and the runner skeleton are committed.
