# Benchmarks

## AlphaForge Quality Benchmark Framework

**Version:** 1.5.0

**Status:** Phase 3.3 — Benchmark Stability Layer is complete. Phase 1
(dataset architecture and benchmark schema), Phase 2 (metric
implementations), Phase 3.1 (synthetic fixture definitions and generators),
Phase 3.2 (runner execution and deterministic reports), and Phase 3.3 (golden
regression, synthetic-v1 baseline, regression comparator, the `benchmark:test`
command, GitHub Actions workflow execution with benchmark report artifact
upload, and the local performance baseline) are complete.

---

## 1. Abstract

This document specifies the AlphaForge quality benchmark framework. It defines
the structure, dataset schema, metric contract, runner architecture, and
golden regression model used to measure reconstruction and refinement quality.

Benchmarks are deterministic, reproducible, and separate from the frozen core.
They consume only the public API and do not modify the reconstruction
mathematics.

---

## 2. Conformance

The key words "MUST", "MUST NOT", "REQUIRED", "SHALL", "SHALL NOT", "SHOULD",
"SHOULD NOT", "RECOMMENDED", "MAY", and "OPTIONAL" in this document are to be
interpreted as described in RFC 2119.

Sections explicitly marked **(Normative)** define mandatory behavior.

Sections explicitly marked **(Informative)** provide rationale, examples, future
direction, and non-binding guidance.

---

## 3. Philosophy

**(Normative)**

The benchmark framework MUST:

- Live outside the frozen `src/` core.
- Consume only the public API boundary.
- Be deterministic and reproducible.
- Separate quantitative synthetic benchmarks from qualitative real-asset benchmarks.
- Define metrics as pure functions with a shared contract.
- Keep benchmark definitions independent of the CLI, manual validation workflows,
  and internal scripts.
- Detect quality regressions by comparing metric values against golden
  baselines under explicit tolerances.

The benchmark framework MUST NOT:

- Modify the reconstruction engine.
- Modify the public API unless explicitly authorized by a later ADR.
- Depend on machine-learning inference.
- Produce non-deterministic output.
- Import from `src/`, `validation/`, or `scripts/`.

---

## 4. Directory structure

**(Informative)**

```
benchmarks/
  datasets/          # JSON benchmark suite manifests
  metrics/           # Metric contract and metric implementations
    helpers/         # Pure deterministic metric helper modules
  runners/           # Benchmark runner
    manifest.mjs     # Manifest loading, validation, and path resolution
    alphaforge-adapter.mjs  # Sole import point of the public API (dist/index.js)
    ground-truth.mjs # Expected alpha/foreground decoding via the public API
    metrics-registry.mjs    # Ordered list of executed metrics
    execute-case.mjs        # Per-case pipeline and metric execution
    report.mjs              # Deterministic report building and serialization
    run.mjs                 # Orchestration entry point and CLI
  fixtures/          # Synthetic fixture definitions and generators
    synthetic/       # Committed fixture definitions (JSON, source of truth)
    generators/      # Deterministic fixture generation pipeline
  reconstruction/    # Generated fixtures
    synthetic/       # Deterministic synthetic fixtures
    real/            # Real AI-generated assets (gitignored)
    expected/        # Generated ground truth images (gitignored)
  golden/            # Committed golden baselines (derived, do not edit by hand)
    synthetic-v1.json   # Baseline for the synthetic suite
  regression/        # Golden regression layer (pure, independent of src/)
    types.mjs        # Golden schema, validation, and rounding policy
    thresholds.mjs   # Default per-metric tolerances
    extract.mjs      # Golden baseline extraction from reports
    comparator.mjs   # Pure golden-vs-report comparison engine
    report.mjs       # Deterministic comparison serialization and summaries
    check.mjs        # Regression check CLI
  performance/       # Performance baseline layer (purely observational, local tool)
    types.mjs        # Performance report and baseline schemas, validation, rounding
    thresholds.mjs   # Acceptable slowdown factors (WARNING 2x, FAIL 3x)
    measure.mjs      # Wall-clock measurement of the benchmark runner
    baseline.mjs     # Official reference baseline extraction (derived, do not edit)
    compare.mjs      # Pure measured-vs-baseline comparison engine
    check.mjs        # Performance regression check CLI
  reports/           # Generated benchmark reports (gitignored)
```

---

## 5. Benchmark manifest schema

**(Normative)**

A benchmark suite is a JSON file with the following top-level fields:

| Field         | Type   | Required | Description                      |
| ------------- | ------ | -------- | -------------------------------- |
| `id`          | string | yes      | Stable identifier for the suite. |
| `name`        | string | yes      | Human-readable name.             |
| `version`     | string | yes      | Manifest version, e.g. "1.0.0".  |
| `description` | string | no       | Short description of the suite.  |
| `cases`       | array  | yes      | Benchmark cases.                 |

Each case MUST contain:

| Field         | Type           | Required | Description                                                       |
| ------------- | -------------- | -------- | ----------------------------------------------------------------- |
| `id`          | string         | yes      | Unique case identifier within the suite.                          |
| `category`    | string         | yes      | Category such as `synthetic`, `character-assets`, `glow-effects`. |
| `difficulty`  | string         | yes      | One of `easy`, `medium`, `hard`.                                  |
| `enabled`     | boolean        | yes      | Whether the runner should include this case.                      |
| `description` | string         | no       | Human-readable description.                                       |
| `inputs`      | object         | yes      | Observation and background specification.                         |
| `expected`    | object \| null | no       | Ground truth paths, or `null` for qualitative cases.              |
| `qualitative` | boolean        | no       | `true` when only qualitative inspection is possible.              |
| `pipeline`    | object         | no       | Optional runner configuration.                                    |

### 5.1 Inputs

```json
{
  "observationA": "../reconstruction/synthetic/case-white.png",
  "observationB": "../reconstruction/synthetic/case-black.png",
  "backgroundA": [1.0, 1.0, 1.0],
  "backgroundB": [0.0, 0.0, 0.0]
}
```

`observationA` and `observationB` are paths relative to the manifest file.
`backgroundA` and `backgroundB` are linear RGB colors in `[0, 1]^3`.

### 5.2 Expected outputs

```json
{
  "expected": {
    "alpha": "../reconstruction/expected/case-alpha.png",
    "foreground": "../reconstruction/expected/case-foreground.png"
  }
}
```

For real assets without ground truth, `expected` MUST be `null` and `qualitative`
SHOULD be `true`.

### 5.3 Pipeline configuration

The `pipeline` field is optional. It MAY contain a `cleanup` object and a `trim`
object, which are passed through to the public `reconstructPipeline` options.
Unknown `pipeline` keys are defects: the runner rejects them with an
`invalid-pipeline-config` error rather than ignoring them.

---

## 6. Metric contract

**(Normative)**

Every benchmark metric MUST return a result matching this shape:

```ts
interface BenchmarkMetricResult {
  name: string;
  score: number; // [0, 1], 1 is perfect
  applicable: boolean;
  raw: Record<string, number>;
}
```

Metric functions MUST:

- Be deterministic.
- Not mutate inputs.
- Return a score in `[0, 1]`.
- Return `applicable: false` when required ground truth is missing.
- Provide raw diagnostic values for debugging.

### 6.1 Normalization policy

**(Normative)**

Every metric score is computed as:

```
score = 1 - clamp(meanError / maxError, 0, 1)
```

where `maxError` is the exact mathematical bound of the error domain. The
benchmark framework uses only two bounds:

- **Alpha error bound = 1.** Alpha channels hold values in `[0, 1]`, so the
  absolute error between two alpha values is bounded by 1.
- **Linear RGB distance bound = √3.** Linear RGB channels hold values in
  `[0, 1]`, so the Euclidean distance between two colors is bounded by the
  diagonal of the unit color cube, `√3`. Distances are divided by `√3`
  before scoring.

Scores therefore range over `[0, 1]`: 1 is perfect, 0 is the worst possible
result. Arbitrary scaling factors, calibration constants, and tuned
thresholds are forbidden; normalization uses only the mathematical bounds of
the underlying value domains.

### 6.2 Applicability

**(Normative)**

A metric reports `applicable: false` when it cannot be computed for a case:

- the required ground truth is missing (for example, qualitative real assets
  have no `expected` data);
- the required region is empty (for example, an expected alpha with no edge
  pixels or no semi-transparent edge pixels);
- the required context is not yet provided by the runner (for example,
  estimated background colors in Phase 2).

When `applicable` is false, the score is always 0 and `raw` is an empty
object. Consumers MUST check `applicable` before interpreting a score.

Metrics MUST throw explicit typed errors for malformed inputs (for example,
missing required context fields or mismatched dimensions). A malformed
present input is a defect, not an inapplicable case.

### 6.3 Metric implementations

**(Normative)**

The following metrics are implemented in Phase 2:

| Metric                        | Module                                               | Score                                                                                    | Requires                                           |
| ----------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `alpha-accuracy`              | `benchmarks/metrics/alpha-accuracy.mjs`              | `1 - MAE(actualAlpha, expectedAlpha)`                                                    | `expectedAlpha`                                    |
| `edge-preservation`           | `benchmarks/metrics/edge-preservation.mjs`           | `1 - MAE` over the ground-truth edge pixels                                              | `expectedAlpha` and edge pixels                    |
| `halo-reduction`              | `benchmarks/metrics/halo-reduction.mjs`              | `1 - mean` normalized linear RGB distance over ground-truth semi-transparent edge pixels | `expectedAlpha`, `expectedForeground`, halo pixels |
| `background-estimation-error` | `benchmarks/metrics/background-estimation-error.mjs` | Not applicable until a later phase supplies estimated background colors                  | Runner-provided estimated backgrounds              |

Edge and halo regions MUST always be defined by the ground-truth expected
alpha, never by the reconstructed alpha.

Helper modules live in `benchmarks/metrics/helpers/`. They are pure,
deterministic, immutable, and independent, and provide:

- `validate-inputs.mjs` — explicit shape and range validation.
- `stats.mjs` — sum, mean, and max.
- `alpha-errors.mjs` — per-pixel alpha error computation.
- `edge-pixels.mjs` — 4-connected edge detection.
- `color-distance.mjs` — Euclidean linear RGB distances.
- `normalize.mjs` — score normalization from bounded errors.

---

## 7. Synthetic vs real benchmarks

**(Normative)**

### 7.1 Synthetic benchmarks

- Ground truth exists because the fixture generator controls both the foreground
  and the compositing.
- They are used for mathematical validation and regression testing.
- Expected outputs are generated deterministically.

### 7.2 Real-asset benchmarks

- Real AI-generated assets do not have ground truth.
- They are used for qualitative inspection and manual QA.
- Quantitative metrics requiring ground truth MUST be skipped.

### 7.3 Synthetic fixture generation

**(Normative)**

Synthetic fixture definitions live in `benchmarks/fixtures/synthetic/` as one
JSON file per fixture. Definitions are the source of truth: every definition
contains the full recipe (dimensions, backgrounds, shape, foreground, optional
contamination) needed to reproduce the fixture deterministically.

The generators in `benchmarks/fixtures/generators/` MUST:

- Generate observations using the forward Porter-Duff "over" equation
  `C = αF + (1 - α)B` in linear RGB.
- Encode sRGB only at the PNG boundary via the public API
  (`linearToSrgb`), never inside the compositing pipeline.
- Be fully deterministic: the same definitions and environment always
  produce byte-identical PNGs.
- Consume only the public API, `sharp`, and Node built-ins. They MUST NOT
  import from `src/`, `validation/`, or `scripts/`.
- Never modify the ground truth when applying contamination. Contamination
  (for example, background color spill) affects only the observation; the
  expected alpha and foreground stay exact.

`benchmarks/datasets/synthetic.json` is a derived artifact: it is generated
from the definitions by the generator and MUST NOT be edited by hand. After
changing a definition, regenerate it:

```bash
pnpm build
node benchmarks/fixtures/generators/generate.mjs
```

PNG encoding quantizes the exact linear ground truth to 8-bit values (1/255
steps). This is the same precision limit real AI-generated assets have, and it
MUST be documented as a limitation; the exact ground truth remains recoverable
from the definitions and generator code.

---

## 8. Runner

**(Normative)**

The benchmark runner lives in `benchmarks/runners/`. It MUST:

- Load a manifest from a given path.
- Validate the manifest structure.
- Resolve relative paths against the manifest directory.
- Skip cases whose `enabled` flag is `false`.
- Execute every enabled case through the public AlphaForge API
  (`reconstructPipeline`) using the declared backgrounds.
- Decode ground truth through the public API (`loadImage` and `srgbToLinear`).
- Execute the registered metrics in fixed order for cases with ground truth.
- Build a deterministic report and return it from `runBenchmarkSuite()`.
- Be importable by the future CLI without requiring CLI-specific dependencies.
- Report per-case failures as structured errors without aborting the suite,
  and exit with a non-zero code when any case fails.

The runner MUST NOT:

- Import from `src/`, `validation/`, `scripts/`, or the fixture generators.
- Import the AlphaForge public API anywhere except
  `benchmarks/runners/alphaforge-adapter.mjs`.
- Modify the public API or recreate AlphaForge reconstruction algorithms.
- Execute the background estimation error metric (see §6.3 and §9.4).
- Emit absolute paths or timestamps in a report.

### 8.1 Public API adapter

`benchmarks/runners/alphaforge-adapter.mjs` is the only runner module that
imports `dist/index.js`. It exposes the exact public functions the framework
relies on: `VERSION`, `loadImage`, `srgbToLinear`, and
`reconstructPipeline`. All other runner modules depend on this adapter.

### 8.2 Status model

Every case in a report carries exactly one status:

| Status        | Meaning                                                              |
| ------------- | -------------------------------------------------------------------- |
| `disabled`    | `enabled` is `false` in the manifest; not executed.                  |
| `passed`      | Pipeline executed and every registered metric computed successfully. |
| `qualitative` | Pipeline executed; no ground truth exists, so no metrics run.        |
| `failed`      | An explicit error occurred; `errors` explains why.                   |

A case whose `expected` data is absent or `null` is `qualitative`. Failed
cases carry structured errors with a stable `code`, a path-independent
`message`, and a manifest-relative `path` when relevant.

### 8.3 Running a suite

```bash
node benchmarks/runners/run.mjs --suite benchmarks/datasets/synthetic.json
node benchmarks/runners/run.mjs --suite benchmarks/datasets/synthetic.json --out /tmp/report.json
```

Without `--out`, the report is written to
`benchmarks/reports/<suite-id>.json`.

The end-to-end regression command chains fixture generation, execution, and
golden comparison (see §10):

```bash
pnpm benchmark:test
```

---

## 9. Report format

**(Normative)**

`runBenchmarkSuite()` returns a report object. The report is serialized
deterministically (stable key order, two-space indentation, trailing newline)
and is byte-identical across repeated runs of the same suite on the same
environment. Reports MUST NOT contain timestamps, wall-clock data, or absolute
paths.

The report is split into two blocks:

- `results` — the deterministic benchmark outcome. This is the section the
  Benchmark Stability Layer (Phase 3.3) compares against golden baselines
  (see §10). It contains no environment-dependent data.
- `execution` — execution metadata for inspection. Informational only; it is
  never considered when comparing golden baselines.

```json
{
  "benchmarkVersion": "1.0.0",
  "results": {
    "suite": { "id": "suite", "name": "Suite", "version": "1.0.0" },
    "cases": [
      {
        "id": "simple-disc",
        "category": "alpha",
        "difficulty": "easy",
        "status": "passed",
        "metrics": [
          {
            "name": "alpha-accuracy",
            "score": 0.9998,
            "applicable": true,
            "raw": { "pixelCount": 65536 }
          }
        ]
      }
    ]
  },
  "execution": {
    "alphaforgeVersion": "0.9.0",
    "nodeVersion": "v22.x",
    "platform": "linux",
    "arch": "x64"
  }
}
```

### 9.1 Report fields

| Field              | Type   | Description                                                       |
| ------------------ | ------ | ----------------------------------------------------------------- |
| `benchmarkVersion` | string | Report schema version. Changes when the report structure changes. |
| `results.suite`    | object | Suite metadata (`id`, `name`, `version`, optional `description`). |
| `results.cases`    | array  | Case results in manifest order.                                   |
| `execution`        | object | `alphaforgeVersion`, `nodeVersion`, `platform`, `arch`.           |

### 9.2 Case result fields

| Field        | Type   | Description                                    |
| ------------ | ------ | ---------------------------------------------- |
| `id`         | string | Case identifier.                               |
| `category`   | string | Case category from the manifest.               |
| `difficulty` | string | Case difficulty from the manifest.             |
| `status`     | string | One of the statuses in §8.2.                   |
| `metrics`    | array  | Metric results in registration order (see §6). |
| `errors`     | array  | Present only when `status` is `failed`.        |

### 9.3 Error entries

Each error entry has:

| Field     | Type   | Description                                                       |
| --------- | ------ | ----------------------------------------------------------------- |
| `code`    | string | Stable identifier: `observation-not-found`, `expected-not-found`, |
|           |        | `invalid-pipeline-config`, `pipeline-error`, or `metric-error`.   |
| `message` | string | Human-readable explanation, never containing absolute paths.      |
| `path`    | string | Manifest-relative file path when the error refers to a file.      |

### 9.4 Metric execution

For a case with ground truth, the runner executes the metrics in the order
defined by `benchmarks/runners/metrics-registry.mjs`: `alpha-accuracy`,
`edge-preservation`, `halo-reduction`. The `background-estimation-error`
metric is intentionally not registered: it requires estimated background
colors in the metric context, which the runner does not yet provide. It will
be activated with refinement integration in a later phase, not prematurely.
Edge and halo regions are always defined by the ground-truth expected alpha.

---

## 10. Golden regression

**(Normative)**

Golden regression protects quality: it detects when reconstruction algorithms
degrade benchmark scores. It does NOT evaluate whether the framework works —
the runner already measures that — and it does NOT compare generated PNG
files, complete reports, execution metadata, timestamps, machine information,
or runtime performance. It compares metric values against recorded baselines
under acceptable tolerances (ADR-021).

### 10.1 Golden baselines

**(Normative)**

A golden baseline is a committed JSON file in `benchmarks/golden/`:

```json
{
  "version": "1.0.0",
  "suite": "alphaforge-synthetic-benchmark-suite",
  "cases": [
    {
      "id": "thin-edges",
      "metrics": {
        "alpha-accuracy": { "score": 0.9999, "tolerance": 0.005 },
        "edge-preservation": { "score": 0.9991, "tolerance": 0.01 },
        "halo-reduction": { "score": 0.9715, "tolerance": 0.01 }
      }
    }
  ]
}
```

Golden files MUST:

- Contain only stable comparison data: metric scores and tolerances.
- Never contain environment information, paths, timestamps, or execution
  metadata.
- Use the exact metric names emitted by the report (`alpha-accuracy`,
  `edge-preservation`, `halo-reduction`). There is no mapping layer between
  golden names and report names.
- Store scores rounded to 4 decimal places (`0.9978`, never
  `0.99783472837482`). The goal is regression detection, not floating point
  identity.

Golden files MUST be derived from real benchmark reports by the extractor
(`benchmarks/regression/extract.mjs`), never hand-written:

```bash
node benchmarks/runners/run.mjs --suite benchmarks/datasets/synthetic.json \
  --out benchmarks/reports/synthetic.json
node benchmarks/regression/extract.mjs \
  --report benchmarks/reports/synthetic.json \
  --out benchmarks/golden/synthetic-v1.json
```

The extractor only includes `passed` cases and `applicable: true` metrics.
Regenerating a baseline is an explicit, reviewed action: it records the
quality of the current implementation.

### 10.2 Tolerance policy

**(Normative)**

Per-metric default tolerances are defined in
`benchmarks/regression/thresholds.mjs` and are baked into the golden file at
extraction time:

| Metric              | Default tolerance |
| ------------------- | ----------------- |
| `alpha-accuracy`    | `0.005`           |
| `edge-preservation` | `0.01`            |
| `halo-reduction`    | `0.01`            |

These defaults reflect the 8-bit PNG quantization noise (1/255 steps) of the
fixture format and small platform differences in metric evaluation. They bound
the environment noise of the measurement, not the quality target of the
algorithms. Per-case overrides are allowed when a case requires a tighter or
looser band.

### 10.3 Comparison model

**(Normative)**

The comparator (`benchmarks/regression/comparator.mjs`) is a pure,
deterministic function that compares the `results` block of a report against a
golden baseline. It imports only Node built-ins and sibling regression modules.

Every golden metric entry is classified into one of three states, where
`baseline` is the stored score, `tolerance` the accepted degradation, and the
WARNING band below the acceptance line has the same width as the tolerance:

| State   | Condition                                                 | Example (baseline 0.990, tolerance 0.005) |
| ------- | --------------------------------------------------------- | ----------------------------------------- |
| PASS    | `actual >= baseline - tolerance`                          | actual 0.991                              |
| WARNING | `baseline - 2*tolerance <= actual < baseline - tolerance` | actual 0.982                              |
| FAIL    | `actual < baseline - 2*tolerance`                         | actual 0.960                              |

Boundary values are inclusive: an actual score exactly at
`baseline - tolerance` is PASS, and exactly at `baseline - 2*tolerance` is
WARNING.

A golden case absent from the report, and a golden metric missing from a
present case (including a case that failed execution), are FAIL conditions:
a case or metric that disappeared is a regression. Report cases or metrics
without a golden entry are `unbaselined` and informational only; they never
affect the exit status. Metrics with `applicable: false` are excluded from
comparison.

### 10.4 Comparison result

**(Normative)**

The comparator returns a deterministic object:

```json
{
  "status": "failed",
  "summary": {
    "compared": 42,
    "passed": 41,
    "warnings": 0,
    "failed": 1,
    "missingCases": 0,
    "missingMetrics": 0,
    "unbaselined": 0
  },
  "regressions": [
    {
      "case": "thin-ring-001",
      "metric": "edge-preservation",
      "baseline": 0.9996,
      "actual": 0.945,
      "delta": -0.0546
    }
  ],
  "warnings": [],
  "missingCases": [],
  "missingMetrics": [],
  "unbaselined": []
}
```

`status` is `passed`, `warning`, or `failed`. `regressions` carries FAIL
entries and `warnings` carries WARNING entries; both use the same entry shape.
Serialization is deterministic (stable key order, two-space indentation,
trailing newline).

### 10.5 Regression check command

**(Normative)**

`pnpm benchmark:test` chains the complete regression flow:

```bash
pnpm build
node benchmarks/fixtures/generators/generate.mjs
node benchmarks/runners/run.mjs --suite benchmarks/datasets/synthetic.json \
  --out benchmarks/reports/synthetic.json
node benchmarks/regression/check.mjs \
  --golden benchmarks/golden/synthetic-v1.json \
  --report benchmarks/reports/synthetic.json
```

The command:

- Regenerates fixtures deterministically (they are gitignored), so a fresh
  checkout can reproduce the comparison.
- Writes the comparison result next to the report
  (`benchmarks/reports/synthetic-comparison.json`).
- Exits with code `1` only when the comparison status is `failed`.
- Exits with code `0` for `passed` and `warning` statuses. WARNING is
  **advisory only**: it flags a small degradation that requires review but
  does not block CI.

The command is intentionally not coupled to `pnpm test`: unit tests and
quality benchmarks measure different things and must stay separable.

### 10.5.1 CI integration

**(Normative)**

The GitHub Actions workflow (`.github/workflows/ci.yml`) runs
`pnpm benchmark:test` in a dedicated `benchmarks` job. Because the command
exits with code `1` only when the comparison status is `failed`, a quality
regression fails CI exactly when the reproducible local command reports it.
`warning` and `passed` statuses do not fail CI (ADR-021). The job uploads the
generated report and comparison (`benchmarks/reports/*.json`) as workflow
artifacts (`benchmark-reports`) on every run — including failed ones — so
regression evidence is preserved for review. The job is deterministic by
construction: fixture regeneration, execution, and comparison are all
deterministic, and reports never contain timestamps or absolute paths.

### 10.6 Performance baselines

**(Normative)**

Performance regression is separate from golden regression (ADR-021). Golden
regression compares quality scores under tolerances; performance baselines
compare wall-clock execution time. The two systems are independent: quality
regression must not be blocked on performance baselines, and performance
measurement must never influence benchmark execution, deterministic
benchmark reports, quality evaluation, or golden regression results. The
performance subsystem is purely observational.

#### 10.6.1 Measurement

The performance layer lives in `benchmarks/performance/`. Measurement is a
local developer tool: it never runs in CI because wall-clock execution time
is environment-dependent and would make CI results flaky.

```bash
pnpm benchmark:perf
```

The command chains build, fixture generation, measurement, and comparison:

```bash
pnpm build
node benchmarks/fixtures/generators/generate.mjs
node benchmarks/performance/measure.mjs --suite benchmarks/datasets/synthetic.json \
  --out benchmarks/reports/performance.json
node benchmarks/performance/check.mjs \
  --baseline benchmarks/performance/synthetic-v1.json \
  --report benchmarks/reports/performance.json
```

`measure.mjs` runs the suite through the benchmark runner and records the
wall-clock duration of every enabled case plus the suite total. It consumes
the runner through its optional timing callback
(`runBenchmarkSuite(suitePath, { onCaseResult })`), which is strictly
observational: it never modifies benchmark execution and never touches the
deterministic report — the report `results` block stays byte-identical with
or without measurement. The measured report is written to
`benchmarks/reports/performance.json` (gitignored). Durations are rounded to
whole milliseconds; the report records the Node version, platform, and
architecture of the measuring machine for context.

#### 10.6.2 Official reference baseline

The committed `benchmarks/performance/synthetic-v1.json` is the project's
**official reference baseline**. It records the execution time of the current
implementation on the maintainer's reference environment, including the
reference `environment` metadata (Node version, platform, architecture).

The official baseline MUST be derived from a measured report by the
extractor, never hand-written:

```bash
node benchmarks/performance/baseline.mjs \
  --report benchmarks/reports/performance.json \
  --out benchmarks/performance/synthetic-v1.json
```

The extractor includes only cases that passed execution in the measured
report; a failed case has no meaningful reference duration. The baseline MUST
NOT be routinely regenerated by contributors: regenerating it records a new
official measurement and requires explicit, reviewed action, exactly like the
golden baseline (ADR-021). Local or CI-runner measurements MUST never be
committed as baselines.

#### 10.6.3 Acceptable limits

**(Normative)**

Acceptable performance limits are defined in
`benchmarks/performance/thresholds.mjs` as multiplicative slowdown factors
over the official reference durations:

| Limit   | Factor | Meaning                                               |
| ------- | ------ | ----------------------------------------------------- |
| WARNING | `2.0`  | `actual > reference * 2` flags a warning (advisory).  |
| FAIL    | `3.0`  | `actual > reference * 3` is a performance regression. |

Classification of a baseline case:

| State   | Condition                                                |
| ------- | -------------------------------------------------------- |
| PASS    | `actual <= reference * 2.0`                              |
| WARNING | `reference * 2.0 < actual <= reference * 3.0` (advisory) |
| FAIL    | `actual > reference * 3.0`                               |

Boundary values are inclusive on the acceptance side: exactly `2.0x` is PASS
and exactly `3.0x` is WARNING. A baseline case missing from the measured
report is a FAIL; measured cases without a baseline entry are informational
only. The limits are deliberately generous because wall-clock time varies
between machines and loads: the goal is detecting gross algorithmic
regressions (for example, an accidental complexity change in a hot path),
never micro-timing differences. WARNING is advisory only; it requires review
but the check exits with code `0`. The check exits with code `1` only when
the comparison status is `failed`. The comparison result is written next to
the measured report (`benchmarks/reports/performance-comparison.json`).

---

## 11. Relationship to the CLI

**(Informative)**

The future CLI (Milestone 9) will delegate to the benchmark runner. It will pass
a suite path and receive a report. The CLI will not re-implement benchmarks or
metrics.

---

## 12. Relationship to validation

**(Informative)**

Real asset suites reference files in `validation/scenarios/`. The benchmark
framework consumes the same scenarios but produces quantitative or qualitative
reports, while manual validation workflows focus on human inspection.

---

## 13. See also

- `benchmarks/README.md`
- `benchmarks/datasets/synthetic.json`
- `benchmarks/datasets/real.json`
- `benchmarks/fixtures/synthetic/`
- `benchmarks/fixtures/generators/`
- `benchmarks/fixtures/README.md`
- `benchmarks/metrics/types.mjs`
- `benchmarks/metrics/alpha-accuracy.mjs`
- `benchmarks/metrics/edge-preservation.mjs`
- `benchmarks/metrics/halo-reduction.mjs`
- `benchmarks/metrics/background-estimation-error.mjs`
- `benchmarks/metrics/helpers/`
- `benchmarks/runners/run.mjs`
- `benchmarks/runners/alphaforge-adapter.mjs`
- `benchmarks/runners/report.mjs`
- `benchmarks/golden/synthetic-v1.json`
- `benchmarks/regression/types.mjs`
- `benchmarks/regression/thresholds.mjs`
- `benchmarks/regression/extract.mjs`
- `benchmarks/regression/comparator.mjs`
- `benchmarks/regression/report.mjs`
- `benchmarks/regression/check.mjs`
- `benchmarks/performance/types.mjs`
- `benchmarks/performance/thresholds.mjs`
- `benchmarks/performance/measure.mjs`
- `benchmarks/performance/baseline.mjs`
- `benchmarks/performance/compare.mjs`
- `benchmarks/performance/check.mjs`
- `docs/validation-strategy.md`
- `ADR-018`, `ADR-019`, `ADR-020`, and `ADR-021` in `ADR.md`
