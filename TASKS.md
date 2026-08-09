# AlphaForge Roadmap

## Milestone 1 — Foundation

- [x] Bootstrap project
- [x] Configure pnpm
- [x] Configure TypeScript
- [x] Configure ESLint
- [x] Configure Vitest
- [x] Configure GitHub Actions

---

## Milestone 2 — Image I/O

- [x] Image loading
- [x] Metadata validation
- [x] Dimension validation
- [x] Validation error hierarchy
- [x] Validation test suite

---

## Milestone 3 — Color Science

- [x] sRGB → Linear RGB
- [x] Linear RGB → sRGB
- [x] Color conversion tests

---

## Milestone 4 — Technical Specification

- [x] Alpha reconstruction specification
- [x] Foreground reconstruction specification
- [x] Numerical stability specification
- [x] Validation strategy
- [x] Cleanup strategy
- [x] Technical review

---

## Milestone 5 — Alpha Reconstruction

- [x] Alpha reconstruction

---

## Milestone 6 — Foreground Reconstruction

- [x] Foreground reconstruction

---

## Milestone 7 — Cleanup Pipeline

- [x] Cleanup pipeline architecture
- [x] Alpha thresholding
- [x] Noise removal
- [x] Morphological cleanup
- [x] Property-based testing
- [x] Cleanup integration tests

---

## Milestone 8 — PNG Export

- [x] PNG export architecture
- [x] PNG export specification
- [x] PNG exporter implementation
- [x] Export tests

---

## Milestone 8.5 — Pipeline Orchestration

- [x] Pipeline orchestration architecture
- [x] Reconstruction pipeline implementation
- [x] Property-based verification for existing mathematical modules
- [x] Pipeline integration tests

---

## Milestone 8.5.1 — Core Mathematical Hardening

- [x] Order-invariance audit
- [x] Foreground reconstruction order-invariance fix
- [x] Regression tests for observation swapping
- [x] Documentation update for dual-observation reconstruction

---

## Milestone 8.5.2 — Background Validation Hardening

- [x] Add background validation module
- [x] Detect declared-vs-measured background color mismatches
- [x] Implement typed BackgroundMismatchError
- [x] Compare declared and measured colors in linear RGB space
- [x] Make validation optional and explicit in the pipeline
- [x] Add unit tests for border sampling and mismatch detection
- [x] Add pipeline integration tests for background validation
- [x] Add property-based tests for deterministic validation output
- [x] Update validation specification
- [x] Update API documentation

---

## Milestone 8.6 — Core Stabilization / Core Freeze

- [x] Complete architecture audit
- [x] Mathematical consistency review
- [x] API review
- [x] Error hierarchy review
- [x] Core Freeze documentation and governance alignment
- [x] Official public API freeze

---

## Milestone 8.7 — Refinement Engine

### 8.7.0 — Refinement Architecture Design

- [x] Architecture proposal
- [x] ADR-015
- [x] ARCHITECTURE update

### 8.7.1 — Background Analysis Specification and API Design

- [x] Background Analysis specification
- [x] Design analyzeBackground() API
- [x] Define result model types
- [x] Identify reusable validation and color primitives

### 8.7.2 — Background Analysis Implementation, Tests and Calibration

- [x] Implement analyzeBackground()
- [x] Border sampling
- [x] Linear RGB analysis
- [x] Variance calculation
- [x] Edge consistency calculation
- [x] Confidence calculation
- [x] Synthetic image tests
- [x] Confidence calibration
- [x] Reliability thresholds
- [x] Calibrated thresholds documented in specification

### 8.7.3 — Documentation and Examples

- [x] Usage examples
- [x] API documentation
- [x] Recommended usage workflows

### 8.7.4 — Refinement Quality Enhancement

#### Phase 1 — Background analysis strategies

- [x] Border-median strategy
- [x] Histogram-peak strategy
- [x] Strategy-specific edge comparison
- [x] Calibration tests
- [x] Specification and API updates

#### Phase 2 — Alpha edge refinement

- [x] Alpha median filter

#### Phase 3 — Alpha-aware background refinement

- [x] Optional `alphaMask` in `analyzeBackground`
- [x] Two-pass workflow integration test

#### Phase 4 — Halo reduction and color decontamination

- [x] Compositing-based color decontamination
- [x] Halo reduction via alpha gating
- [x] Golden-image regression fixtures

#### Documentation

- [x] ADR-016

---

## Milestone 8.7.5 — Pixel-Perfect Output Cropping

- [x] Architecture decision (ADR-017)
- [x] `src/trim/` module design
- [x] Pure `Float32Array` bounding-box scan
- [x] `trimTransparentBorders()` public API
- [x] `TrimError` typed error
- [x] `alphaThreshold` option with default `0.001`
- [x] Pipeline integration via `trim` option
- [x] Unit tests for bounding-box removal, single pixels, edge touching, semi-transparent edges, and fully transparent error
- [x] Property-based tests for determinism, dimensions, pixel preservation, and input immutability
- [x] Golden-image regression tests
- [x] `API.md`, `ARCHITECTURE.md`, `docs/specifications/trim.md`, and `TASKS.md` updates

---

## Milestone 8.8 — Examples & Validation Infrastructure

- [x] Refactor `examples/` into user-focused public API examples
- [x] Create `scripts/` for internal utilities and synthetic asset generation
- [x] Create `validation/` for manual QA workflows and real AI-generated asset scenarios
- [x] Create `benchmarks/` directory structure for future quantitative evaluation
- [x] Migrate `examples/reconstruct-pipeline/` harness into the correct locations
- [x] Update `ARCHITECTURE.md`, `README.md`, and validation documentation
- [x] Keep the public API frozen and do not modify `src/` algorithms

---

## Milestone 8.9 — Quality Benchmark Framework

### Phase 1 — Dataset architecture and benchmark schema

- [x] Define benchmark dataset structure and ground-truth format
- [x] Benchmark metric contract
- [x] Benchmark runner skeleton
- [x] Dataset schema and runner skeleton tests
- [x] ADR-018, `docs/benchmarks.md`, and `benchmarks/README.md` updates

### Phase 2 — Metric implementations

- [x] Edge preservation metrics
- [x] Halo reduction metrics
- [x] Alpha accuracy metrics
- [x] Background estimation error metrics
- [x] Unit tests for each metric
- [x] Metric helper modules (validation, statistics, edge detection, color distance, normalization)
- [x] Normalization policy documented in `docs/benchmarks.md`

### Phase 3 — Benchmark Quality Infrastructure

#### Phase 3.1 — Synthetic Benchmark Fixtures

- [x] Synthetic fixture definitions (15 committed definitions across 5 categories, ADR-019)
- [x] Deterministic fixture generators (shapes, Porter-Duff compositing, contamination, PNG encoding)
- [x] Derived synthetic suite manifest regeneration
- [x] Deterministic fixture generation tests (schema, shapes, compositing, byte-identical regeneration, generator isolation)
- [x] Documentation updates (`docs/benchmarks.md` v1.2.0, `benchmarks/README.md`, `scripts/README.md`, `ARCHITECTURE.md`)

#### Phase 3.2 — Benchmark Execution Pipeline

- [x] Public API adapter confined to `benchmarks/runners/alphaforge-adapter.mjs`
- [x] Runner metric integration (alpha-accuracy, edge-preservation, halo-reduction)
- [x] Case execution through `reconstructPipeline` with status model (disabled/passed/qualitative/failed)
- [x] Deterministic report generation split into `results` and `execution` blocks
- [x] CLI entry point (`--suite`, `--out`) with non-zero exit on failed cases
- [x] No absolute paths or timestamps in reports
- [x] Runner execution, error, report, and isolation tests
- [x] Background estimation error metric remains postponed
- [x] Documentation updates (`docs/benchmarks.md` v1.3.0, `benchmarks/README.md`, `ARCHITECTURE.md`, ADR-020)

#### Phase 3.3 — Benchmark Stability Layer

##### Golden Regression

- [x] Define golden score format
- [x] Create ADR-021 — Golden Regression and Benchmark Stability Architecture
- [x] Create synthetic-v1 golden baseline
- [x] Implement metric comparison engine
- [x] Define degradation thresholds
- [x] Add regression tests

##### CI Integration

- [x] Add reproducible benchmark command (`benchmark:test`, exits 1 on FAIL regressions)
- [x] Run benchmarks in the GitHub Actions workflow and fail CI on unacceptable regression
- [x] Preserve benchmark reports as CI artifacts

##### Performance Baseline

- [x] Measure benchmark execution time
- [x] Define acceptable performance limits
- [x] Detect performance regressions

---

## Milestone 9 — CLI

- [x] ADR-023 — `reconstructPipeline` cleanup option passthrough (API completeness correction)
- [x] ADR-024 — CLI architecture (top-level `cli/`, public-API-only boundary, `node:util parseArgs`)
- [x] `alphaforge reconstruct` command (background analysis, explicit backgrounds, cleanup, trim, export)
- [x] `alphaforge analyze` command (deterministic background analysis report)
- [x] Global `--help` / `--version` usage
- [x] CLI consumes the public API (`dist/index.js`) only; no `src/` imports (enforced by import-boundary test)
- [x] Paired background flag validation (`--background-a`/`--background-b`) with usage error (exit code 2)
- [x] `--verbose` pipeline execution summary (backgrounds, confidence, cleanup stages, trim, dimensions, crop)
- [x] CLI unit tests, integration tests, and determinism checks
- [x] CLI user documentation (`docs/cli.md`) and `README.md` updates
- [ ] Reuse benchmark definitions for CLI quality reports (deferred — benchmark infrastructure remains developer tooling)
- [x] No direct dependency on internal scripts

---

## Milestone 10 — Documentation

- [x] User documentation (README.md onboarding, docs/cli.md, docs/manual-testing.md)
- [x] API documentation review for CLI context (docs/cli.md references API.md)
- [x] Examples review after CLI integration (CLI equivalents added to all 8)
- [x] Benchmarks review after 8.9 (docs/cli.md, benchmarks/README.md updated)

---

## Milestone 11 — v1.0

- [ ] Release Candidate
- [ ] Performance validation
- [ ] Cross-platform validation
- [ ] v1.0.0
