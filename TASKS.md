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

### 8.7.1 — Background Analysis Specification and Implementation Preparation

- [x] Background Analysis specification
- [ ] Design analyzeBackground() API
- [ ] Define result model types
- [ ] Identify reusable validation and color primitives

### 8.7.2 — Background Analysis Implementation and Verification

- [ ] Implement analyzeBackground()
- [ ] Border sampling
- [ ] Linear RGB analysis
- [ ] Variance calculation
- [ ] Edge consistency calculation
- [ ] Confidence calculation
- [ ] Synthetic image tests
- [ ] Confidence calibration
- [ ] Reliability thresholds

### 8.7.3 — Documentation and Examples

- [ ] Usage examples
- [ ] API documentation
- [ ] Recommended usage workflows

### 8.7.4 — Future Refinement Features

- [ ] Border median strategies
- [ ] Histogram clustering
- [ ] Alpha-aware analysis
- [ ] Edge refinement
- [ ] Halo reduction
- [ ] Color decontamination

---

## Milestone 9 — CLI

- [ ] Command line interface

---

## Milestone 10 — Documentation

- [ ] User documentation
- [ ] API documentation
- [ ] Examples
- [ ] Benchmarks

---

## Milestone 11 — v1.0

- [ ] Release Candidate
- [ ] Performance validation
- [ ] Cross-platform validation
- [ ] v1.0.0
