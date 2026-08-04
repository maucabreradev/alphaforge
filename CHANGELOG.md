# Changelog

All notable changes to AlphaForge are documented in this file.

This project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

AlphaForge is currently pre-1.0. Until version 1.0.0 is released, the public API may still receive necessary corrections that are part of the Core Stabilization process. The project goal is to reach a stable 1.0.0 Core API as soon as the Core Freeze is complete.

## [Unreleased]

### Added

- **Command-line interface (Milestone 9).** Added a deterministic `alphaforge` CLI as a top-level `cli/` package that consumes the public `dist/index.js` API.
  - `alphaforge reconstruct` runs the full pipeline with auto-detected or declared backgrounds, all optional cleanup stages (`threshold`, `noiseRemoval`, `alphaMedianFilter`, `morphology`, `colorDecontamination`), background validation, transparent-border trimming, and PNG export.
  - `alphaforge analyze` estimates a background color from an image border using the `border-mean`, `border-median`, or `histogram-peak` strategy.
  - `alphaforge help` and `alphaforge version` print usage text and the package version.
  - Strict flag parsing with explicit exit codes: `0` success, `1` processing error, `2` usage error.
  - Documented in `docs/cli.md`.

### Fixed

- `alphaforge help`, `alphaforge version`, and `alphaforge <command> --help` now
  print the correct output; previously the bare subcommands failed with
  "Unknown command".
- Reconstruct and analyze failures now report the actual library error (for
  example the image path, validation issues, or the pipeline stage that
  failed) instead of a generic "Reconstruction pipeline failed" message.
- `--background` can no longer be combined with `--background-a`/`--background-b`,
  and `--background-border-width`/`--background-threshold` now require
  `--validate-background` instead of being silently ignored.

### Changed

- **Pipeline cleanup passthrough (ADR-023).** The public `ReconstructPipelineCleanupOptions` now exposes the already-implemented `alphaMedianFilter` and `colorDecontamination` stages through `reconstructPipeline()`. This is strictly additive: omitting the new options produces identical output to before.

### Documentation

- Added `ADR-023: Pipeline cleanup passthrough` and `ADR-024: CLI architecture`.
- Reserved `ADR-022` for the benchmark performance baseline.
- Added `docs/cli.md` with the full CLI reference.
- Updated `README.md` with a CLI usage section, available scripts, and the project documentation map.

## [0.9.0] - 2026-08-03

### Summary

First Core Freeze release. The mathematical reconstruction engine and the public API are frozen.

### Core Freeze

- Officially declared the AlphaForge Core frozen.
- Stabilized the deterministic reconstruction engine: image loading, validation, linear RGB color conversion, Porter-Duff alpha reconstruction, symmetric foreground reconstruction, optional cleanup, and PNG export.
- Froze the public API surface documented in `API.md`.
- Added `ADR-014: Public API Freeze`, establishing the public API boundary, semantic versioning expectations, and the future extension strategy through optional refinement layers.
- Future visual improvements, background inference, and edge-aware refinements must be implemented outside the core engine.

### Governance

- Began the Core Freeze documentation and governance alignment.
- Added `Article XXI — Immutable Mathematical Core` to `CONSTITUTION.md`, establishing that the mathematical reconstruction engine is the immutable foundation of AlphaForge and that visual improvements must remain optional and external to the core engine.
- Added `ADR-013: Core Freeze` documenting the decision to freeze the Porter-Duff reconstruction engine as the stable foundation of the project.
- Created `CHANGELOG.md` to track project history.

### Documentation

- Updated `PROJECT.md` to reflect the Core Frozen state and completed milestones.
- Updated `README.md` to reflect the Core Frozen state and prepared release installation and usage notes.
- Updated `ARCHITECTURE.md` to document the `Validation → Color Science` dependency and to introduce a future optional Refinement extension point.
- Updated `API.md` with an explicit error contract documenting `cause`, `context`, and `issues` properties.
- Reviewed and aligned all five reconstruction pipeline specifications (`alpha-reconstruction.md`, `foreground-reconstruction.md`, `cleanup.md`, `validation.md`, `png-export.md`) with the current implementation.
  - Specifications now carry a stable status and version `1.0.0`.
  - Obsolete branch references and change log sections were removed.
  - Obsolete implementation notes were updated or removed.

### Changed

- No functional or API behavior changes were made in this release.
