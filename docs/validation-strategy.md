# Validation Strategy

This document describes how AlphaForge validates real AI-generated assets.

## Layers of verification

AlphaForge uses four complementary layers of verification:

| Layer             | Location      | Purpose                                                 | Judgment                |
| ----------------- | ------------- | ------------------------------------------------------- | ----------------------- |
| Automated tests   | `tests/`      | Unit, integration, property-based, and regression tests | Deterministic pass/fail |
| Manual validation | `validation/` | Human inspection of real AI-generated assets            | Subjective visual QA    |
| Benchmarks        | `benchmarks/` | Quantitative quality metrics                            | Numerical scores        |
| Examples          | `examples/`   | Public API usage demonstrations                         | Educational             |

## Automated tests

Automated tests are the primary correctness gate. They verify:

- Mathematical invariants (determinism, immutability, valid ranges)
- Expected outputs on synthetic inputs
- Error handling and validation
- Integration between modules
- Regression behavior on golden images

See `ARCHITECTURE.md` and `tests/` for details.

## Manual validation

Real AI-generated images do not always satisfy the ideal compositing assumptions
used by the reconstruction mathematics. Manual validation evaluates AlphaForge on
real assets and judges whether the output is visually acceptable.

### Scenario categories

The `validation/scenarios/` directory organizes real assets by challenge:

- `character-assets/` — hair, fur, clothing edges
- `object-assets/` — hard edges, reflections, product photography
- `icon-assets/` — small sizes, crisp edges, anti-aliasing
- `ui-assets/` — panels, buttons, frames, shadows
- `glow-effects/` — semi-transparent glows, bloom, particles
- `hair-fur-details/` — fine strands and transparency
- `semi-transparent-edges/` — glass, water, smoke, fog
- `difficult-backgrounds/` — gradients, texture, noise, non-uniform backgrounds

### Workflow

The manual validation workflow lives in `validation/workflows/reconstruct-with-metrics.mjs`.

Build the project, generate synthetic assets, and run a manual validation:

```bash
pnpm build
node scripts/generate-synthetic-assets.mjs
node validation/workflows/reconstruct-with-metrics.mjs \
  validation/outputs/synthetic/observation-white.png \
  validation/outputs/synthetic/observation-black.png \
  validation/outputs/synthetic/result.png \
  --reference validation/outputs/synthetic/original-reference.png \
  --debug
```

Inspect the output and debug artifacts in a viewer that supports transparency.

### What to inspect

1. **Transparency correctness** — background areas are transparent, not gray or colored.
2. **Color correctness** — the foreground shows its original color without obvious background tint.
3. **Edge quality** — difficult regions (hair, leaves, thin structures, semi-transparent areas) retain detail.
4. **Cleanup behavior** — noise removal and morphology do not eat into real foreground edges.
5. **Decontamination** — background color spill near edges is reduced without distorting real foreground colors.

### Real assets

- Real assets are placed in `validation/scenarios/` for local validation.
- Real assets are **not** committed to the repository.
- Use only assets you have permission to validate locally.

## Benchmarks

Quantitative benchmarks are implemented in `benchmarks/`. The benchmark framework
uses JSON manifests to define suites. The real-asset suite in
`benchmarks/datasets/real.json` references scenarios in `validation/scenarios/`,
allowing the same real assets to be used for both manual validation and
qualitative benchmarking.

Benchmarks produce metrics such as:

- Edge preservation
- Halo reduction
- Alpha accuracy
- Background estimation error

See `benchmarks/README.md` and `docs/benchmarks.md` for the full specification.

## Relationship to the CLI

The CLI (Milestone 9, complete) does not implement manual validation logic. It reuses the public API and the scenario definitions from `validation/`. The CLI may also consume benchmark definitions from `benchmarks/` to produce quality reports (deferred per TASKS.md).

## See also

- `validation/README.md`
- `benchmarks/README.md`
- `ARCHITECTURE.md`
- `docs/specifications/background-analysis.md`
