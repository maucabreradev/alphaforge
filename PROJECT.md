# PROJECT.md

# AlphaForge

> Deterministic post-processing for AI-generated production assets.

---

# Vision

AlphaForge is an open-source toolkit that bridges the gap between generative AI and professional production pipelines.

Modern AI image models can create extraordinary artwork, but they still lack many of the deterministic guarantees required for professional workflows.

AlphaForge exists to solve this problem.

Instead of generating images, AlphaForge transforms AI-generated assets into production-ready deliverables through mathematically correct, deterministic image processing.

The long-term goal is to become the reference open-source toolkit for post-processing AI-generated assets.

---

# Mission

Our mission is simple:

> Transform AI-generated images into production-ready digital assets using deterministic algorithms instead of visual guesswork.

Every algorithm implemented by AlphaForge should be:

- mathematically correct
- deterministic
- reproducible
- production-ready
- extensively tested
- independent from machine learning inference

---

# Project Documentation

This repository keeps its documentation close to the code so that both humans and AI assistants can rely on a single source of truth.

- **PROJECT.md** defines the project vision, mission, scope, goals, and success criteria.
- **CONSTITUTION.md** defines the permanent values and non-negotiable principles that govern every decision.
- **ARCHITECTURE.md** describes the high-level architecture, module responsibilities, dependency rules, and data flow.
- **API.md** is the canonical registry of the public API. Any export not listed there is internal.
- **ADR.md** records accepted architectural decisions in a lightweight format.
- **TASKS.md** tracks the roadmap, milestones, and current priorities.
- **CLAUDE.md** contains the development workflow for AI coding assistants.
- **README.md** is the end-user quick-start and contribution entry point.
- **CHANGELOG.md** tracks project history and releases.
- **docs/specifications/** contains the formal technical specifications for the reconstruction pipeline and refinement engine:
  - `alpha-reconstruction.md` — normative alpha reconstruction specification.
  - `foreground-reconstruction.md` — normative foreground color recovery specification.
  - `cleanup.md` — normative cleanup and post-processing specification.
  - `validation.md` — normative input validation specification.
  - `png-export.md` — normative PNG export specification.
  - `background-analysis.md` — deterministic background analysis specification.

---

# Current Status

AlphaForge Core is **frozen**.

The deterministic reconstruction pipeline is implemented and tested: image loading, input validation, optional background validation, linear RGB color conversion, Porter-Duff alpha reconstruction, symmetric foreground reconstruction, optional cleanup, and PNG export. The public API surface is frozen and documented in `API.md`.

The Refinement Engine is implemented as an optional layer above the frozen core. Its first capability, deterministic background analysis via `analyzeBackground()`, is now implemented, calibrated, documented, and exposed through the public API in `API.md` and `src/index.ts`.

Milestone 8.7.4 — Refinement Quality Enhancement is complete. It added the `border-median` and `histogram-peak` background analysis strategies, optional `alphaMask` support for two-pass background refinement, the `alphaMedianFilter` cleanup stage, and `decontaminateForeground` / `colorDecontamination` for alpha-gated halo reduction. All new features are optional and sit above the frozen core.

---

# Milestones

The following milestones are complete:

- Foundation: project bootstrap, TypeScript, pnpm, ESLint, Vitest, GitHub Actions.
- Image I/O: image loading, metadata validation, dimension validation.
- Color Science: sRGB ↔ linear RGB conversion.
- Technical Specifications: reconstruction, cleanup, validation, and export specifications.
- Alpha Reconstruction: deterministic Porter-Duff alpha recovery.
- Foreground Reconstruction: symmetric foreground color recovery.
- Cleanup Pipeline: alpha thresholding, noise removal, morphological cleanup.
- PNG Export: RGBA8 PNG export using the existing color conversion boundary.
- Pipeline Orchestration: end-to-end reconstruction pipeline.
- Core Mathematical Hardening: observation-order invariance for foreground reconstruction.
- Background Validation Hardening: optional declared-vs-measured background color validation.
- Core Stabilization / Core Freeze: frozen Core API and mathematical reconstruction engine.
- Refinement Engine (internal): deterministic background analysis via `analyzeBackground()`.
- Refinement Engine Public API Stabilization: background analysis exposed as a public API.
- Refinement Quality Enhancement (Milestone 8.7.4): background analysis strategies, alpha-aware sampling, alpha median filtering, and color decontamination.

The active milestone is **Milestone 9 — CLI**, which provides command-line access to the public API.

---

# The Problem

Modern image generation models are becoming extraordinarily capable.

However, they still present limitations that make them difficult to integrate into professional pipelines.

Examples include:

- Missing alpha channels
- Edge contamination
- Background color bleeding
- Geometry drift during edits
- Non-repeatable edits
- Inconsistent transparency
- Color contamination
- Poor validation capabilities

Traditional solutions such as chroma keying, threshold selection or AI segmentation often introduce additional artifacts and cannot guarantee deterministic results.

Professional production pipelines require precision.

---

# Our Philosophy

AI should be responsible for creativity.

AlphaForge should be responsible for precision.

Generative models create.

AlphaForge validates.

Generative models imagine.

AlphaForge guarantees.

---

# Core Principles

The permanent principles that govern AlphaForge are defined in `CONSTITUTION.md`.

The project is committed to determinism, mathematical correctness over heuristics, production quality, modular architecture, and stable public APIs.

---

# Current Scope

The initial version of AlphaForge focuses on deterministic alpha reconstruction using two AI-generated renders.

Pipeline:

AI Render (White Background)
│
▼
AI Render (Near-Black Background)
│
▼
Image Validation
│
▼
Linear RGB Conversion
│
▼
Mathematical Alpha Reconstruction
│
▼
Foreground Color Recovery
│
▼
Optional Cleanup
│
▼
PNG Export

This workflow eliminates the need for chroma key techniques while preserving anti-aliasing, semi-transparent pixels, shadows and fine edge details.

---

# Future Scope

Alpha reconstruction is only the first capability.

Future versions may include additional deterministic processing modules, including:

- Geometry verification
- Difference visualization
- Batch processing
- Automatic quality reports
- Image alignment verification
- Advanced cleanup filters
- Additional Refinement strategies (edge refinement)
- Asset optimization
- WebAssembly support
- GPU acceleration

Every new feature must align with the project's core philosophy.

---

# Project Goals

## Primary Goals

- Recover mathematically accurate alpha channels.
- Preserve original image quality.
- Eliminate chroma key workflows.
- Validate AI-generated assets before processing.
- Build a reliable production pipeline.
- Provide an intuitive TypeScript API.
- Offer a professional CLI.
- Maintain comprehensive automated testing.

---

## Secondary Goals

- High performance.
- Extensive documentation.
- Visual debugging tools.
- Batch processing.
- Browser compatibility.
- NPM distribution.
- Long-term API stability.

---

# Non Goals

AlphaForge is intentionally **not**:

- an image editor
- a Photoshop replacement
- an AI image generator
- a segmentation model
- a background removal AI
- a computer vision framework
- a general image manipulation library

The project focuses exclusively on deterministic post-processing of AI-generated assets.

---

# Intended Users

AlphaForge is designed for:

- Game developers
- Technical artists
- AI artists
- Pipeline engineers
- Tool developers
- UI designers
- Automation engineers
- Open-source contributors

---

# Design Principles

Every feature should follow these priorities. They are a concrete expression of the higher-level principles in `CONSTITUTION.md`.

1. Correctness before performance.
2. Simplicity before complexity.
3. Readability before cleverness.
4. Explicitness before magic.
5. Composition before inheritance.
6. Pure functions whenever possible.
7. Stable APIs over rapid changes.

---

# Quality Standards

No feature is considered complete until it satisfies:

- deterministic output
- automated tests
- documentation
- benchmark coverage (when applicable)
- type safety
- code review
- production readiness

---

# Open Source Philosophy

AlphaForge is built as a community project.

We welcome contributions that improve:

- mathematical correctness
- architecture
- performance
- documentation
- developer experience
- reliability
- testing

Every significant technical decision should be documented.

Every contribution should leave the project better than it was found.

---

# Success Criteria

AlphaForge will be considered successful when developers trust it as the default solution for deterministic post-processing of AI-generated assets.

Success is measured by:

- reliability
- correctness
- maintainability
- community adoption
- documentation quality
- production usage

Not by the number of features.

---

# Long-Term Vision

We envision AlphaForge becoming the standard toolkit that developers integrate after AI image generation and before production deployment.

Whether the asset is:

- a game icon,
- a cosmetic item,
- a UI component,
- a trading card,
- a logo,
- an illustration,
- or any future AI-generated asset,

AlphaForge should ensure that it is technically correct, production-ready and fully deterministic.

---

# Project Motto

> AI creates. AlphaForge perfects.
