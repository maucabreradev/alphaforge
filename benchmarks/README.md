# Benchmarks

This directory will contain quantitative quality benchmarks for AlphaForge.

## Status

Milestone 8.8 creates the directory structure only. The actual benchmark metrics and runners will be implemented in **Milestone 8.9 — Quality Benchmark Framework**.

## Planned structure

```
benchmarks/
  README.md
  reconstruction/
    synthetic/        # Deterministic synthetic fixtures
    real/             # Real AI-generated assets (gitignored)
  metrics/
    edge-preservation.mjs
    halo-reduction.mjs
    alpha-accuracy.mjs
    background-estimation-error.mjs
  reports/
    # Generated benchmark reports (gitignored)
```

## Planned metrics

- **Edge preservation** — measure how well fine details are retained
- **Halo reduction** — measure background color spill near foreground edges
- **Alpha accuracy** — compare reconstructed alpha against a known reference
- **Background estimation error** — measure how close `analyzeBackground()` is to the true background

## Relationship to other directories

- `validation/` — provides scenarios and fixtures for manual QA.
- `scripts/` — will generate synthetic benchmark fixtures.
- `tests/` — contains automated pass/fail tests.
- `benchmarks/` — will produce quantitative quality scores and comparison reports.

## Notes

- `benchmarks/reconstruction/real/` is gitignored. Real AI-generated assets should not be committed.
- `benchmarks/reports/` is gitignored. Reports are generated on demand.
- Synthetic fixtures and metric definitions may be committed once they are deterministic and reproducible.
