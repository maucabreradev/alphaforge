# Benchmarks

This directory contains quantitative quality benchmarks for AlphaForge.

## Status

**Phase 3.3 — Benchmark Stability Layer** is complete. Phase 1 (dataset
architecture and benchmark schema), Phase 2 (metric implementations), Phase
3.1 (synthetic fixture definitions and generators), Phase 3.2 (runner
execution and deterministic reports), and Phase 3.3 (golden regression with
the synthetic-v1 baseline, a pure comparison engine, the `benchmark:test`
command, GitHub Actions workflow execution with benchmark report artifact
upload, and the local performance baseline) are done.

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
    background-estimation-error.mjs  # Background estimation error metric (postponed)
    helpers/
      validate-inputs.mjs  # Input shape and range validation
      stats.mjs            # Sum, mean, and max
      alpha-errors.mjs     # Per-pixel alpha error computation
      edge-pixels.mjs      # 4-connected edge detection
      color-distance.mjs   # Linear RGB distance helpers
      normalize.mjs        # Score normalization from bounded errors
  runners/
    manifest.mjs         # Manifest loading, validation, and path resolution
    alphaforge-adapter.mjs  # Sole import point of the public API (dist/index.js)
    ground-truth.mjs     # Expected alpha/foreground decoding via the public API
    metrics-registry.mjs # Ordered list of executed metrics
    execute-case.mjs     # Per-case pipeline and metric execution
    report.mjs           # Deterministic report building and serialization
    run.mjs              # Orchestration entry point and CLI
  golden/
    synthetic-v1.json    # Golden baseline for the synthetic suite (derived, do not edit)
  regression/
    types.mjs            # Golden schema, validation, and score rounding
    thresholds.mjs       # Default per-metric tolerances
    extract.mjs          # Golden baseline extraction from reports
    comparator.mjs       # Pure golden-vs-report comparison engine
    report.mjs           # Deterministic comparison serialization and summaries
    check.mjs            # Regression check CLI
  performance/
    types.mjs            # Performance report and baseline schemas, validation, rounding
    thresholds.mjs       # Acceptable slowdown factors (WARNING 2x, FAIL 3x)
    measure.mjs          # Wall-clock measurement of the benchmark runner
    baseline.mjs         # Official reference baseline extraction (derived, do not edit)
    compare.mjs          # Pure measured-vs-baseline comparison engine
    check.mjs            # Performance regression check CLI
    synthetic-v1.json    # Official reference baseline for the synthetic suite (derived, do not edit)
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
pnpm build
node benchmarks/fixtures/generators/generate.mjs
node benchmarks/runners/run.mjs --suite benchmarks/datasets/synthetic.json
```

The suite is executed through the public AlphaForge API (`dist/index.js`),
metrics run for every enabled case with ground truth, and the report is
written to `benchmarks/reports/<suite-id>.json`:

```bash
node benchmarks/runners/run.mjs --suite benchmarks/datasets/synthetic.json --out /tmp/report.json
```

The runner exits with code `1` when any case fails. It is designed to be
imported and delegated to by the CLI (`runBenchmarkSuite`); this integration
remains deferred per TASKS.md.

## Golden regression

The benchmark system also acts as a regression protection layer: metric
scores are compared against a committed golden baseline
(`benchmarks/golden/synthetic-v1.json`) under explicit tolerances. The
end-to-end command chains fixture generation, execution, and comparison:

```bash
pnpm benchmark:test
```

The comparison classifies every metric entry as PASS, WARNING, or FAIL:

- **PASS** — `actual >= baseline - tolerance`.
- **WARNING** — degradation within the warning band below the acceptance
  line. Advisory only: it requires review but does not block CI.
- **FAIL** — degradation beyond the warning band. The command exits with
  code `1`.

Missing cases and missing metrics are FAIL conditions; report entries without
a baseline are informational only. Baselines are derived from real reports by
`benchmarks/regression/extract.mjs` and must never be hand-edited:

```bash
node benchmarks/runners/run.mjs --suite benchmarks/datasets/synthetic.json \
  --out benchmarks/reports/synthetic.json
node benchmarks/regression/extract.mjs \
  --report benchmarks/reports/synthetic.json \
  --out benchmarks/golden/synthetic-v1.json
```

See `docs/benchmarks.md` §10 and ADR-021 for the full comparison model.

## Performance baseline

The performance subsystem (`benchmarks/performance/`) is a purely
observational, local developer tool. It measures the wall-clock execution
time of the benchmark runner and compares it against the committed official
reference baseline. It never runs in CI, and it never influences benchmark
execution, deterministic benchmark reports, quality evaluation, or golden
regression results (ADR-021).

```bash
pnpm benchmark:perf
```

The command chains fixture generation, measurement, and comparison:

```bash
pnpm build
node benchmarks/fixtures/generators/generate.mjs
node benchmarks/performance/measure.mjs --suite benchmarks/datasets/synthetic.json \
  --out benchmarks/reports/performance.json
node benchmarks/performance/check.mjs \
  --baseline benchmarks/performance/synthetic-v1.json \
  --report benchmarks/reports/performance.json
```

- `measure.mjs` records the per-case and total wall-clock duration of the
  runner execution (via the runner's optional timing callback, which never
  affects the deterministic report) and writes
  `benchmarks/reports/performance.json` (gitignored).
- Acceptable limits are multiplicative slowdown factors over the reference
  durations: WARNING at 2x and FAIL at 3x
  (`benchmarks/performance/thresholds.mjs`).
- `check.mjs` classifies every baseline case as PASS, WARNING, or FAIL and
  exits with code `1` only when the comparison status is `failed`; WARNING is
  advisory.

`benchmarks/performance/synthetic-v1.json` is the project's **official
reference baseline**. It records the execution time of the current
implementation on the maintainer's reference environment and must NOT be
routinely regenerated by contributors. Baselines are derived from real
measured reports by `benchmarks/performance/baseline.mjs` and must never be
hand-edited:

```bash
node benchmarks/performance/baseline.mjs \
  --report benchmarks/reports/performance.json \
  --out benchmarks/performance/synthetic-v1.json
```

Only cases that passed execution enter the baseline. Regenerating the
baseline records a new official measurement and requires explicit, reviewed
action, exactly like the golden baseline. Local or CI-runner measurements
must never be committed as baselines. See `docs/benchmarks.md` §10.6 for the
full model.

## Reports

`runBenchmarkSuite()` returns a deterministic report split into two blocks:

- `results` — the deterministic benchmark outcome (suite metadata, per-case
  statuses, and metric scores). This is the section the golden regression
  layer (Phase 3.3, Benchmark Stability Layer) compares.
- `execution` — informational metadata (AlphaForge version, Node version,
  platform, architecture).

Reports never contain timestamps or absolute paths, so repeated runs of the
same suite on the same environment are byte-identical. Case statuses are
`disabled`, `passed`, `qualitative`, and `failed`. Failed cases carry
structured errors; see `docs/benchmarks.md` for the full schema. The
regression check writes its comparison result next to the report
(`benchmarks/reports/<suite-id>-comparison.json`).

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
- `tests/` — contains automated pass/fail tests for the benchmark framework, including metric unit tests, fixture generation tests, runner execution tests, and golden regression tests under `tests/benchmarks/regression/`.
- `benchmarks/` — produces quantitative quality scores and comparison reports.

## Notes

- `benchmarks/reconstruction/synthetic/`, `benchmarks/reconstruction/real/`, and `benchmarks/reconstruction/expected/` are gitignored.
- Real AI-generated assets should not be committed.
- Reports and comparison results (including performance reports) are generated on demand and should not be committed.
- Dataset manifests, metric contracts, metric helpers, metric implementations, fixture definitions, generators, runner modules, golden baselines, regression modules, and performance modules are committed.
- Golden baselines and the official performance baseline are derived artifacts (like the dataset manifest) and must not be edited by hand.
