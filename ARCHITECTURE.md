# ARCHITECTURE.md

# AlphaForge Architecture

> High-level architecture of the AlphaForge platform.

---

# Purpose

This document defines the architectural organization of AlphaForge.

Its goals are:

- keep the project modular
- preserve long-term maintainability
- define subsystem boundaries
- minimize coupling
- maximize testability
- make future extensions predictable

This document intentionally avoids implementation details.

Implementation may evolve.

Architecture should remain stable.

---

# Architectural Philosophy

AlphaForge follows five fundamental principles:

- Clean Architecture
- SOLID
- Functional-first design
- Modular composition
- Deterministic processing

The system is designed as a processing pipeline composed of small independent modules.

Each module should solve one problem exceptionally well.

---

# High-Level Pipeline

```
                AI Generated Images
                       │
                       ▼
              Input Validation
                       │
                       ▼
            Image Consistency Check
                       │
                       ▼
              Color Space Conversion
                       │
                       ▼
          Mathematical Reconstruction
                       │
                       ▼
            Foreground Reconstruction
                       │
                       ▼
              Optional Post Processing
                       │
                       ▼
                  PNG Export
                       │
                       ▼
                    Output
```

`Debug & Diagnostics` is a side branch that may consume data from any stage but never modifies production output.

Each stage must be deterministic.

No stage should modify responsibilities belonging to another stage.

---

# Layered Architecture

```
CLI
 │
 ▼
Public API
 │
 ▼
Refinement (optional)
 │
 ▼
Pipeline
 │
 ├─────────────┐
 ▼             ▼
Validation   Reconstruction
 │             │
 ▼             ▼
Utilities    Color Science
 │             │
 └──────┬──────┘
        ▼
     Image IO
```

Refinement is an optional analysis layer. It produces information consumed by
callers; it does not modify the frozen reconstruction engine or the pipeline.

Dependencies always point downward.

Lower layers never depend on upper layers.

---

# Project Structure

```
alphaforge/

src/

    api/          # Public API boundary (current: src/index.ts)

    refinement/   # Optional deterministic analysis above the frozen core

    pipeline/

    validation/   # Input validation

    reconstruction/

    color/

    cleanup/

    trim/

    export/

    debug/        # Future diagnostic utilities

    io/

    utils/

tests/            # Automated unit, integration, and property-based tests

docs/             # Specifications and architecture documentation

cli/              # User-facing CLI application (consumer of the public API)

examples/         # User-facing public API examples

scripts/          # Internal developer utilities and manual validation assets

validation/       # Manual QA workflows and real AI-generated asset scenarios

benchmarks/       # Quantitative quality benchmarks

.github/
```

Every directory has one responsibility.

---

# Core Modules

## API

Responsible for the public TypeScript interface.

Responsibilities:

- expose library functions
- validate configuration
- keep backward compatibility

The current public API boundary is `src/index.ts`. A dedicated `src/api/` module may be introduced in a future milestone if the public surface grows beyond what the package root can cleanly express.

Must never contain image processing logic.

---

## Refinement

Optional deterministic analysis of input assets.

Responsibilities:

- analyze image content before reconstruction
- report statistical measurements, confidence scores, and reliability concerns
- provide information that callers may use to configure the frozen pipeline

The first refinement capability is background analysis. It measures border
pixels in linear RGB space and reports a candidate background color with
uniformity and confidence metadata. See `docs/specifications/background-analysis.md`
for the detailed specification.

Refinement must never modify the reconstruction engine or the pipeline. It must
never use machine-learning inference. It must never invent information that is
not derivable deterministically from the input image.

Refinement may depend on IO and Color for primitives such as the ImageData
type and color space conversion. It must not depend on Validation,
Reconstruction, or Pipeline internals.

---

## CLI

Provides command-line access.

Responsibilities:

- parse arguments
- display progress
- report errors
- invoke API

Must never implement algorithms.

The CLI is a consumer application that lives at the top level in `cli/`, separate
from the library source tree. It consumes AlphaForge exclusively through the
compiled public API boundary (`dist/index.js`) and must never import internal
`src/` modules. It is implemented as a TypeScript package with its own
`cli/tsconfig.json` and emits to `cli/dist/`. The CLI surface is minimal
(`reconstruct`, `analyze`, `--help`, `--version`); benchmark infrastructure
remains developer tooling isolated from the CLI. See `docs/cli.md` and
`ADR-024`.

---

## Pipeline

Coordinates execution.

Responsibilities:

- orchestrate modules
- enforce execution order
- propagate configuration
- collect metrics

The pipeline owns the workflow.

It does not own algorithms.

---

## Validation

Ensures inputs are safe to process.

Responsibilities:

- metadata validation
- dimension validation
- optional background color mismatch validation
- future alignment and quality checks

Background validation converts sRGB border samples to linear RGB for comparison, so this module depends on Color Science.

Validation never modifies images.

---

## Color Science

Responsible for color correctness.

Responsibilities:

- sRGB conversion
- Linear RGB conversion
- gamma correction
- color utilities

All internal processing assumes RGBA8 as the canonical pixel representation.

No alpha reconstruction belongs here.

---

## Reconstruction

The mathematical core.

Responsibilities:

- alpha recovery
- foreground recovery
- compositing equations
- numerical stability

This module should remain independent from image loading.

---

## Cleanup

Optional deterministic refinements.

Examples:

- alpha threshold
- morphology
- denoising
- tiny artifact removal

Cleanup must never invent information.

---

## Trim

Optional deterministic geometry transformation.

Responsibilities:

- remove transparent borders from reconstructed alpha/foreground pairs
- compute the smallest integer-pixel bounding box of visible pixels
- preserve every visible pixel exactly
- expose the applied crop rectangle

Trim is the only module in the optional post-processing layer that may change
image geometry. It is opt-in and does not modify the reconstruction engine.

---

## Export

Responsible for output generation.

Examples:

- PNG
- metadata
- debug outputs

No mathematical processing belongs here.

---

## Debug

Diagnostic tools.

Examples:

- difference maps
- alpha visualization
- heat maps
- statistics

Debugging should never modify production output.

---

## IO

Responsible only for reading and writing files.

Supported formats:

- PNG
- JPEG
- WebP (future)

IO should never perform mathematical processing.

---

# Top-Level Project Directories

The following directories live at the repository root and are not part of the source tree. They are organized by audience and purpose.

## `cli/`

The user-facing command-line application. The CLI is a consumer of the library:
it invokes the public API through `dist/index.js` and never imports internal
`src/` modules or implements algorithms. It is built separately from the
library (see `cli/tsconfig.json`, `ADR-024`, and `docs/cli.md`).

## `tests/`

Automated verification. Contains unit tests, integration tests, regression tests, and property-based tests. Tests are deterministic and run in CI. They do not require human judgment.

## `examples/`

User-facing examples. Each example demonstrates one public API concept with a small, runnable script. Examples use only the public API. They are not internal tooling, not validation harnesses, and not benchmarks.

## `scripts/`

Internal developer utilities. Contains tooling that contributors and maintainers use to prepare manual validation assets or automate repository tasks. Scripts are not shipped to npm and are not part of the public API. Synthetic benchmark fixtures are owned by the benchmark framework (`benchmarks/fixtures/`), not by this directory.

## `validation/`

Manual QA workflows and real-world asset scenarios. Contains human-in-the-loop workflows that evaluate AlphaForge on real AI-generated images. Outputs are gitignored. Validation is distinct from automated tests because it requires visual inspection and subjective judgment.

## `benchmarks/`

Quantitative quality evaluation. Contains benchmark fixtures, metric definitions, golden baselines, regression tooling, and generated reports. Benchmarks are deterministic and reproducible. They measure quality properties such as edge preservation, halo reduction, alpha accuracy, and background estimation error, and they detect quality regressions when reconstruction algorithms evolve.

Metrics are implemented as pure deterministic functions in `benchmarks/metrics/` over a shared contract. Small helper modules under `benchmarks/metrics/helpers/` provide input validation, statistics, edge detection, color distance, and score normalization. Scores are normalized using only the mathematical bounds of the value domains (alpha errors by 1, linear RGB distances by √3).

Synthetic fixtures are defined as committed JSON definitions in `benchmarks/fixtures/synthetic/` — the single source of truth — and generated by the deterministic pipeline in `benchmarks/fixtures/generators/`. Generation runs in linear RGB using the forward Porter-Duff "over" equation and encodes sRGB only at the PNG boundary via the public API. The suite manifest `benchmarks/datasets/synthetic.json` is a derived artifact regenerated from the definitions; it must not be edited by hand.

The benchmark framework is implemented as a top-level evaluation layer. It consumes only the public API and uses JSON manifests to define benchmark suites. The runner (`benchmarks/runners/`) executes each case through the public API, runs the registered metrics, and produces deterministic reports. All public API access is confined to `benchmarks/runners/alphaforge-adapter.mjs`; no other benchmark module imports the public package boundary. Reports separate deterministic results from execution metadata so golden comparison ignores environment noise. The future CLI delegates to the benchmark runner rather than re-implementing metrics.

Golden regression (`benchmarks/regression/`) is a pure, deterministic evaluation layer that compares the metric scores of a report against committed golden baselines (`benchmarks/golden/`). Baselines are derived from real reports by the extractor — never hand-written — and store rounded scores with explicit tolerances. The comparator classifies every metric entry as PASS, WARNING, or FAIL, treats missing cases and metrics as regressions, and never imports the public API, `src/`, the runner, or the fixture generators. The `benchmark:test` command chains fixture generation, execution, and golden comparison, failing only on FAIL regressions; WARNING is advisory. The GitHub Actions workflow runs this command in a dedicated CI job and uploads the generated reports as artifacts, so quality regressions fail CI deterministically.

Performance baselines (`benchmarks/performance/`) are a purely observational, local developer tool, fully separate from quality regression. The subsystem measures the wall-clock execution time of the benchmark runner through its optional timing callback — which never modifies benchmark execution or the deterministic report — and compares the measured durations against the committed official reference baseline under multiplicative slowdown limits (WARNING 2x, FAIL 3x). It never runs in CI and never influences quality evaluation (ADR-021). The official reference baseline is derived from a measured report on the maintainer's reference environment and must not be routinely regenerated.

## Separation of concerns

- `cli/` are for users (command-line workflows).
- `examples/` are for users.
- `scripts/` are for contributors.
- `validation/` are for human QA.
- `benchmarks/` are for quantitative evaluation.
- `tests/` are for automated pass/fail verification.

This separation prevents the CLI from depending on temporary scripts, keeps user documentation clean, and ensures that quality evaluation can evolve independently.

---

# Dependency Rules

Dependencies always point downward. Higher layers may depend on lower layers; lower layers never depend on higher layers.

## Module dependency graph

```
                ┌────────────┐
                │     CLI      │
                └──────┬───────┘
                       │
                 ┌──────┴───────┐
                 │  Public API    │
                 │ (src/index.ts) │
                 └──────┬───────┘
                        │
                 ┌──────┴───────┐
                 │   Refinement   │
                 │  (optional)    │
                 └──────┬───────┘
                        │
                 ┌──────┴───────┐
                 │    Pipeline    │
                 └──────┬───────┘
                       │
   ┌───────────────────┼───────────────────┐
   │                   │                   │
   ▼                   ▼                   ▼
┌──────────┐    ┌────────────┐    ┌──────────┐
│Validation│    │Reconstruction│   │  Export  │
└─────┬─────┘   └─────┬──────┘    └─────┬────┘
      │     │           │                 │
      │     │     ┌─────┴─────┐           │
      │     └────►│   Color   │◄──────────┘
      │           │  Science  │
      │           └─────┬─────┘
      │           ┌─────┴─────┐
      │           │  Cleanup  │
      │           └─────┬─────┘
      │           ┌─────┴─────┐
      │           │    Trim   │
      │           └─────┬─────┘
      │                 │
      └─────────────────┴─────────────────┘
                          │
                   ┌──────┴──────┐
                   │   Image IO  │
                   └─────────────┘
```

## Allowed dependencies

| Layer | Module                      | May depend on                                                                      |
| ----- | --------------------------- | ---------------------------------------------------------------------------------- |
| 4     | CLI                         | Public API                                                                         |
| 4     | Public API (`src/index.ts`) | Refinement, Pipeline, Validation, Reconstruction, Cleanup, Trim, Export, Color, IO |
| 3     | Refinement                  | IO, Color                                                                          |
| 3     | Pipeline                    | IO, Validation, Color, Reconstruction, Cleanup, Trim                               |
| 2     | Validation                  | IO, Color                                                                          |
| 2     | Reconstruction              | Color                                                                              |
| 2     | Export                      | Color, Reconstruction                                                              |
| 1     | Cleanup                     | Reconstruction                                                                     |
| 1     | Trim                        | Reconstruction                                                                     |
| 1     | Color                       | IO                                                                                 |
| 0     | IO                          | (none)                                                                             |

## Forbidden

- Export calling Cleanup
- Export calling Trim
- Cleanup calling Validation
- Trim calling Validation or Export
- Validation calling Export
- Refinement calling Reconstruction internals
- CLI calling algorithms directly
- IO performing mathematical operations
- Circular dependencies

---

# Data Flow

```
Image Pair

↓

Validation

↓

Linear RGB

↓

Recover Alpha

↓

Recover Foreground

↓

Cleanup

↓

Encode PNG

↓

Output
```

Each stage produces immutable data.

Whenever practical, transformations should return new objects instead of mutating inputs.

---

# Functional Design

AlphaForge favors pure functions.

Preferred:

```
output = recoverAlpha(input)
```

Avoid:

```
image.recoverAlpha()
```

Functions should be deterministic.

Functions should avoid hidden state.

---

# Error Handling

Errors should be explicit.

Never silently ignore invalid data.

Every recoverable error should provide:

- cause
- context
- suggested solution

Unexpected errors should never be swallowed.

---

# Configuration

Configuration should be immutable.

Example:

```
RecoveryOptions

↓

Pipeline

↓

Read-only
```

Modules must never mutate configuration objects.

---

# Performance Strategy

Performance is important.

Correctness is mandatory.

Optimization priorities:

1. Algorithmic improvements
2. Memory efficiency
3. Parallel processing
4. SIMD
5. GPU acceleration

Micro-optimizations should only occur after profiling.

---

# Testing Strategy

Every module must have:

- unit tests
- integration tests
- regression tests

Critical algorithms require golden image tests.

Architecture should maximize isolated testing.

---

# Verification Architecture

Verification is a cross-cutting concern. Every layer must be testable in isolation, and production-critical algorithms must be verified through multiple complementary strategies.

## Verification layers

- **Unit tests** verify known examples, expected outputs, and error handling.
- **Integration tests** verify that modules compose correctly through the pipeline.
- **Property-based tests** verify universal invariants across generated inputs.

## Where property-based testing applies

Property-based testing is required for:

- mathematical transformations
- color space conversions
- alpha and foreground reconstruction
- cleanup operations
- deterministic pipelines

## Common invariants

Property tests should verify properties such as:

- deterministic output for identical inputs
- input immutability
- valid numerical ranges
- no `NaN` or `Infinity` values
- dimension preservation
- idempotence where mathematically expected

## Constraints

Property tests do not replace unit tests or integration tests.

Both example-based and property-based verification are required for algorithms that transform mathematical data.

---

# Extensibility

Future modules should integrate without modifying existing ones.

Examples:

```
Alignment

Batch

GPU

WASM

Python

Rust

Metrics

Plugins
```

The optional **Refinement** layer sits above the frozen core. It may analyze
input images (for example, background color analysis) or consume deterministic
core output (for example, edge refinement, halo reduction, or color
decontamination). It must not modify the reconstruction engine or alter its
deterministic output. Refinement features must remain optional and composable.

The architecture should remain open for extension but closed for modification.

---

# Public API Philosophy

The public API should remain intentionally small.

Internal complexity should never leak into user code.

Preferred:

```ts
await recoverAlpha(options);
```

Not:

```ts
new InternalPipeline().createValidator().createColorConverter().recover().cleanup();
```

Simple API.

Powerful internals.

---

# Public API Contract

The public API is defined exclusively by `API.md`.

Only exports documented in `API.md` are considered Public and covered by the stability contract. Internal modules, functions, and types may evolve without notice.

Consumers should rely only on the Public API documented in `API.md`.

---

# Architectural Constraints

AlphaForge must never:

- depend on machine learning inference
- require internet access
- require cloud services
- require external APIs
- hide processing steps
- produce non-deterministic output

---

# Future Evolution

As the project grows, new capabilities should appear as independent modules rather than expanding existing ones.

Preferred:

```
reconstruction/

cleanup/

alignment/

validation/
```

Not:

```
utils/

helpers/

misc/

common/
```

Generic folders should be avoided.

---

# Architecture Motto

> Small deterministic modules.
>
> Clear responsibilities.
>
> Predictable evolution.
