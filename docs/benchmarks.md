# Benchmarks

## AlphaForge Quality Benchmark Framework

**Version:** 1.2.0

**Status:** Phase 3.1 — Synthetic benchmark fixtures. Phase 1 (dataset
architecture and benchmark schema), Phase 2 (metric implementations), and
Phase 3.1 (synthetic fixture definitions and generators) are complete.
Phase 3.2 (runner metric integration, reports, and golden regression) is
pending.

---

## 1. Abstract

This document specifies the AlphaForge quality benchmark framework. It defines
the structure, dataset schema, metric contract, and runner architecture used to
measure reconstruction and refinement quality.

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

The benchmark framework MUST NOT:

- Modify the reconstruction engine.
- Modify the public API unless explicitly authorized by a later ADR.
- Depend on machine-learning inference.
- Produce non-deterministic output.

---

## 4. Directory structure

**(Informative)**

```
benchmarks/
  datasets/          # JSON benchmark suite manifests
  metrics/           # Metric contract and metric implementations
    helpers/         # Pure deterministic metric helper modules
  runners/           # Benchmark runner
  fixtures/          # Synthetic fixture definitions and generators
    synthetic/       # Committed fixture definitions (JSON, source of truth)
    generators/      # Deterministic fixture generation pipeline
  reconstruction/    # Generated fixtures
    synthetic/       # Deterministic synthetic fixtures
    real/            # Real AI-generated assets (gitignored)
    expected/        # Generated ground truth images (gitignored)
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
object. The exact shape is left to the runner and the public API contract.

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

The benchmark runner lives in `benchmarks/runners/run.mjs`. It MUST:

- Load a manifest from a given path.
- Validate the manifest structure.
- Resolve relative paths against the manifest directory.
- Prepare a deterministic report skeleton.
- Be importable by the future CLI without requiring CLI-specific dependencies.

The runner MUST NOT:

- Import from `src/` or `validation/workflows/`.
- Modify the public API.
- Execute metrics (runner metric integration is scheduled for Phase 3.2).

---

## 9. Relationship to the CLI

**(Informative)**

The future CLI (Milestone 9) will delegate to the benchmark runner. It will pass
a suite path and receive a report. The CLI will not re-implement benchmarks or
metrics.

---

## 10. Relationship to validation

**(Informative)**

Real asset suites reference files in `validation/scenarios/`. The benchmark
framework consumes the same scenarios but produces quantitative or qualitative
reports, while manual validation workflows focus on human inspection.

---

## 11. See also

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
- `docs/validation-strategy.md`
- `ADR-018` and `ADR-019` in `ADR.md`
