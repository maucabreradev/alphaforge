# Benchmarks

## AlphaForge Quality Benchmark Framework

**Version:** 1.0.0

**Status:** Phase 1 — Dataset architecture and benchmark schema.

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
  runners/           # Benchmark runner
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
- Execute metrics in Phase 1.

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
- `benchmarks/metrics/types.mjs`
- `benchmarks/runners/run.mjs`
- `docs/validation-strategy.md`
- `ADR-018` in `ADR.md`
