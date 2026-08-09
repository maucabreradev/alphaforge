# ADR.md

# Architecture Decision Records

This document contains lightweight records of accepted architectural decisions for AlphaForge.

Only accepted decisions are recorded here. Proposals and discussions should happen in issues or pull requests before an ADR is added.

## Index

| Number  | Title                                                                        | Status   |
| ------- | ---------------------------------------------------------------------------- | -------- |
| ADR-001 | Use TypeScript with strict mode                                              | Accepted |
| ADR-002 | Use pnpm as package manager                                                  | Accepted |
| ADR-003 | Use Vitest as test runner                                                    | Accepted |
| ADR-004 | Use ESLint for static analysis                                               | Accepted |
| ADR-005 | Use Sharp as the image loading backend                                       | Accepted |
| ADR-006 | Use RGBA8 as the canonical internal image representation                     | Accepted |
| ADR-007 | Use Conventional Commits                                                     | Accepted |
| ADR-008 | Use a main/develop/feature branch workflow with squash merge                 | Accepted |
| ADR-009 | Use Float32Array and LinearImageData for linear RGB color processing         | Accepted |
| ADR-010 | Verification Strategy Using Property-Based Testing                           | Accepted |
| ADR-011 | PNG Export Strategy                                                          | Accepted |
| ADR-012 | Background Validation Before Inference                                       | Accepted |
| ADR-013 | Core Freeze                                                                  | Accepted |
| ADR-014 | Public API Freeze                                                            | Accepted |
| ADR-015 | Refinement Layer Architecture                                                | Accepted |
| ADR-016 | Refinement Quality Enhancement — Phase 8.7.4                                 | Accepted |
| ADR-017 | Deterministic Transparent Border Cropping                                    | Accepted |
| ADR-018 | Benchmark Framework Architecture                                             | Accepted |
| ADR-019 | Benchmark Fixture Generation Architecture                                    | Accepted |
| ADR-020 | Benchmark Execution and Report Architecture                                  | Accepted |
| ADR-021 | Golden Regression and Benchmark Stability Architecture                       | Accepted |
| ADR-022 | Benchmark Performance Baseline                                               | Accepted |
| ADR-023 | ReconstructPipeline Cleanup Option Passthrough (API Completeness Correction) | Accepted |
| ADR-024 | CLI Architecture                                                             | Accepted |

## ADR-001: Use TypeScript with strict mode

- **Status:** Accepted
- **Context:** AlphaForge needs a typed, maintainable language for production-grade image processing. Type safety is essential for correctness and refactoring confidence.
- **Decision:** Use TypeScript with `strict` mode enabled and additional conservative compiler flags.
- **Rationale:** Strict typing catches errors early, improves code clarity, and aligns with the project's determinism and correctness goals.

## ADR-002: Use pnpm as package manager

- **Status:** Accepted
- **Context:** A package manager must install dependencies deterministically and efficiently.
- **Decision:** Use pnpm for dependency management.
- **Rationale:** pnpm provides fast, deterministic installs, strict dependency resolution, and disk-efficient storage.

## ADR-003: Use Vitest as test runner

- **Status:** Accepted
- **Context:** The project needs a modern test runner that supports TypeScript and ESM natively.
- **Decision:** Use Vitest for unit, integration, and regression tests.
- **Rationale:** Vitest supports TypeScript and ESM without extra transpilation, offers fast watch mode, and integrates well with the existing toolchain.

## ADR-004: Use ESLint for static analysis

- **Status:** Accepted
- **Context:** Consistent code style and static analysis are needed to keep the codebase maintainable.
- **Decision:** Use ESLint with TypeScript-aware rules.
- **Rationale:** ESLint is the standard TypeScript linter, configurable, and can be enforced in CI.

## ADR-005: Use Sharp as the image loading backend

- **Status:** Accepted
- **Context:** AlphaForge needs robust image decoding and encoding without implementing its own codecs.
- **Decision:** Use the Sharp library for image loading.
- **Rationale:** Sharp is mature, widely used, supports common formats, and provides raw RGBA data efficiently.

## ADR-006: Use RGBA8 as the canonical internal image representation

- **Status:** Accepted
- **Context:** All processing algorithms need a single, predictable pixel format to keep math simple and deterministic.
- **Decision:** Represent every loaded image as RGBA8 (four 8-bit channels) through the `ImageData` interface.
- **Rationale:** A unified pixel format simplifies algorithm implementation, reduces conversion bugs, and is sufficient for production assets. Other formats are converted at the IO boundary.

## ADR-007: Use Conventional Commits

- **Status:** Accepted
- **Context:** A consistent commit format makes history readable and enables automated tooling.
- **Decision:** All commits must follow the Conventional Commits specification.
- **Rationale:** Conventional Commits are machine-readable, support release automation, and improve code review.

## ADR-008: Use a main/develop/feature branch workflow with squash merge

- **Status:** Accepted
- **Context:** A lightweight branching model is needed to keep `main` stable while allowing parallel feature work.
- **Decision:**
  - `main` is the production-ready branch.
  - `develop` is the integration branch.
  - Work happens in `feature/*` and `fix/*` branches.
  - Branches are merged into `develop` using squash merge.
  - Releases are prepared by merging `develop` into `main`.
- **Rationale:** Squash merge keeps history clean, short-lived branches isolate risk, and periodic merges to `main` create clear release boundaries.

## ADR-009: Use Float32Array and LinearImageData for linear RGB color processing

- **Status:** Accepted
- **Context:** Alpha reconstruction and other future processing stages need to operate in linear RGB color space to preserve mathematical correctness. The IO layer uses RGBA8 (`Uint8Array`) for storage efficiency, but linear RGB values require higher precision and a different data layout.
- **Decision:**
  - Use `Float32Array` to store linear RGB color values.
  - Introduce a dedicated `LinearImageData` type with format `linear-rgba8`.
  - All color science and reconstruction algorithms operate on `LinearImageData`.
  - sRGB only exists at the library input and output boundaries.
- **Rationale:** Floating-point storage preserves the precision needed for gamma-encoded values and future compositing math. A separate type prevents confusion between sRGB and linear data and makes the pipeline's color space contract explicit.

## ADR-010: Verification Strategy Using Property-Based Testing

- **Status:** Accepted
- **Context:** AlphaForge processes mathematical transformations over large input spaces, including floating-point color values, alpha channels, image dimensions, and reconstruction parameters. Traditional example-based testing can verify known inputs and expected outputs, but it cannot exhaustively prove that algorithmic invariants hold across the entire valid input space.
- **Decision:** AlphaForge adopts property-based testing as a complementary verification strategy. It is required alongside unit and integration testing for production-critical algorithms.

  Property-based testing must be considered for:

  - mathematical transformations
  - color conversions
  - alpha reconstruction
  - foreground reconstruction
  - cleanup operations
  - image processing pipelines
  - deterministic transformations

- **Testing Responsibilities:**

  Unit tests verify:

  - known examples
  - expected outputs
  - error handling
  - regression cases

  Property tests verify:

  - universal invariants
  - edge cases
  - mathematical guarantees

- **Required Properties:** Common properties to verify include:

  - deterministic output for identical inputs and configuration
  - input immutability
  - valid output ranges
  - no `NaN` or `Infinity` values
  - dimension preservation
  - idempotence when mathematically expected

- **Implementation:** The current test framework is Vitest, and property-based tests are implemented using a property-testing library such as fast-check.

- **Constraints:** Property tests do not replace unit tests. Both strategies are required for production-critical algorithms. Property tests should focus on invariants, not specific examples.

- **Consequences:**

  Benefits:

  - stronger correctness guarantees
  - safer refactoring
  - better edge case detection

  Costs:

  - additional test complexity
  - longer execution time

- **Rationale:** Property-based testing aligns with AlphaForge's commitment to determinism, mathematical correctness, and production reliability. It provides a systematic way to verify that invariants hold across generated inputs, complementing the targeted coverage of unit and integration tests.

## ADR-011: PNG Export Strategy

- **Status:** Accepted
- **Context:** AlphaForge currently reconstructs production-ready assets internally
  using `ForegroundImageData` and `AlphaChannelData`. The final pipeline stage must
  convert these mathematical representations into standard PNG assets.

  PNG export introduces architectural concerns:

  - where encoding responsibility belongs
  - color conversion boundaries between linear RGB and sRGB
  - dependency usage
  - deterministic processing guarantees

- **Decision:**

  - PNG export will be implemented as a dedicated export module.
  - The new module location will be `src/export/`.
  - Sharp will be reused as the PNG encoder.
  - Image loading and image exporting remain separate responsibilities.
  - Export must not duplicate color science logic.
  - The existing `linearToSrgb` conversion must be reused.
  - Export produces standard RGBA8 PNG files.
  - The initial public API will be path-based.
  - Export operations are asynchronous because Sharp is asynchronous.

  **Architectural Responsibilities:**

  - `src/io/` is responsible for reading external images, decoding image formats,
    and producing `ImageData`.
  - `src/color/` is responsible for sRGB ↔ Linear RGB conversion and color
    correctness.
  - `src/reconstruction/` is responsible for mathematical alpha recovery and
    foreground recovery.
  - `src/cleanup/` is responsible for deterministic post-processing.
  - `src/export/` is responsible for converting final reconstructed data into
    PNG output and encoding PNG files.

  **Public API Decision:**

  The initial public API contract is:

  ```ts
  exportPng(options: ExportPngOptions): Promise<ExportResult>
  ```

  with the supporting types:

  ```ts
  interface ExportPngOptions {
    readonly foreground: ForegroundImageData;
    readonly alpha: AlphaChannelData;
    readonly path: string;
  }

  interface ExportResult {
    readonly path: string;
    readonly bytes: number;
  }
  ```

- **Rejected Alternatives:**

  - **Buffer-only export:** Rejected because the current primary use case is
    production asset generation, CLI compatibility is more important initially,
    and additional APIs can be introduced later if justified.
  - **Export combined with cleanup:** Rejected because cleanup and export have
    different responsibilities and combining them would violate module
    separation.
  - **Custom PNG encoder:** Rejected because it adds unnecessary complexity,
    duplicates existing dependency capabilities, and Sharp already exists as the
    image backend.

- **Consequences:**

  **Positive:**

  - small stable API
  - minimal additional dependencies
  - CLI friendly
  - consistent with current architecture
  - preserves separation of concerns

  **Negative:**

  - Sharp remains part of the implementation details
  - future browser or WASM support may require another encoding layer

- **Rationale:** A dedicated export module keeps the conversion boundary clear,
  reuses the proven color conversion logic, and lets the public API focus on the
  single task of producing a PNG file from reconstructed data.

## ADR-012: Background Validation Before Inference

- **Status:** Accepted
- **Context:** AlphaForge reconstruction assumes that the two background colors
  `B1` and `B2` provided by the caller are exactly the colors used to render the
  observations. Real-world validation has shown that AI-generated images often use
  backgrounds that differ from the requested color values (for example, a
  requested black background may be rendered as `[11,11,11]`). Feeding incorrect
  colors into the Porter-Duff reconstruction equations produces alpha errors and
  gray contamination in the output.

  A possible response is to add an optional background inference module that
  automatically replaces the caller's values with measured values. Before adding
  such a module, AlphaForge needs a deterministic way to warn the caller that the
  declared and measured colors disagree. Without this layer, inference would be
  silently changing the mathematical assumptions of the pipeline, hiding the
  root cause from the user and making debugging harder.

- **Decision:**

  - Add a dedicated background validation step in `src/validation/` that checks
    whether the caller-provided background colors are consistent with the colors
    measured on the image borders.
  - The comparison must be performed in linear RGB space, because the
    reconstruction mathematics operate in linear RGB and sRGB distance does not
    reflect the physical error introduced into the equations.
  - Validation is optional and explicit. It is not enabled by default. Callers
    opt in to the validation and choose whether the pipeline rejects a mismatch.
  - When validation is enabled and the mismatch exceeds a deterministic
    threshold, the pipeline throws a typed `BackgroundMismatchError` and does
    not continue with mathematically invalid assumptions.
  - The validation layer reports the mismatch and explains that AI-generated
    backgrounds may differ from the requested colors. It does not infer or
    replace the caller's values.
  - Background inference and replacement belongs to a future milestone
    (Milestone 8.6) and will not be implemented here.

- **Rejected Alternatives:**

  - **Silent inference without validation:** Rejected because it would hide the
    root cause from the caller, violate the principle of explicit behavior, and
    make the pipeline harder to debug and test.
  - **sRGB RGB distance comparison:** Rejected because raw sRGB distance does not
    correspond to the error introduced into the linear RGB reconstruction
    equations. The comparison must be performed in the same color space as the
    mathematics.
  - **Default validation on:** Rejected to preserve backward compatibility and to
    keep the validation feature explicit. The caller must request background
    validation.
  - **Warning mode that continues silently:** Rejected for the default behavior.
    A future warning mode may be added, but the initial default behavior is to
    reject the mismatch so that invalid assumptions are not silently propagated.

- **Consequences:**

  **Positive:**

  - Users receive a clear, typed error when their declared colors disagree with
    the image content.
  - The reconstruction core remains unchanged and mathematically correct.
  - The validation layer creates a clean foundation for future optional
    background inference.
  - The comparison is deterministic and testable.

  **Negative:**

  - Callers must opt in to background validation and supply the correct colors.
  - The threshold is an additional configurable parameter that must be
    documented and tested.

- **Rationale:** Validation is a safer first step than inference. It preserves the
  mathematical correctness of the pipeline, gives users actionable feedback, and
  keeps the architecture modular. A future inference module can reuse the same
  measurement logic and decide whether replacement is appropriate.

## ADR-013: Core Freeze

- **Status:** Accepted
- **Context:** The AlphaForge reconstruction engine is built on the Porter-Duff
  two-observation compositing model. The core pipeline — input validation, color
  space conversion, alpha reconstruction, foreground reconstruction, optional
  cleanup, and PNG export — has been implemented, tested, and reviewed. The
  mathematical foundations are closed-form, deterministic, and independent of
  machine-learning inference.

  Before declaring the Core API stable, the project needs a clear boundary
  between the frozen mathematical core and future optional improvements. Without
  that boundary, visual refinements or convenience features could accidentally
  alter the deterministic reconstruction model, breaking reproducibility and
  long-term API stability.

- **Decision:**

  - The mathematical reconstruction engine is frozen as the stable foundation of
    AlphaForge.
  - The core engine includes the Porter-Duff alpha reconstruction, symmetric
    foreground reconstruction, the linear RGB color conversion boundary, and the
    deterministic input validation that guards the model assumptions.
  - Future visual quality improvements, background inference, and edge-aware
    refinements must be implemented outside the reconstruction engine.
  - A future optional Refinement subsystem may be introduced as a composable
    layer that operates on the output of the core engine, not inside it.
  - The core engine will only change to fix demonstrable mathematical defects;
    changes for visual preference or convenience are not permitted.

- **Rejected Alternatives:**

  - **Keeping the core open for continuous iteration:** Rejected because it would
    prevent downstream users from relying on deterministic output and would make
    regression testing impossible.
  - **Embedding visual refinements inside the reconstruction engine:** Rejected
    because it would couple subjective improvements to the mathematical model and
    risk altering reproducible output.
  - **Freezing only the public function signatures while allowing internal
    algorithm changes:** Rejected because AlphaForge's value is the deterministic
    mathematical behavior, not just the shape of the API.

- **Consequences:**

  **Positive:**

  - The reconstruction engine becomes a trustworthy, long-term foundation.
  - Users can rely on deterministic output for a fixed Core API version.
  - Visual improvements can evolve without destabilizing production pipelines.
  - The separation of concerns improves maintainability and testability.

  **Negative:**

  - Future changes to the core require stronger justification.
  - New capabilities that need core modifications must go through a deliberate
    amendment process rather than routine feature work.

- **Rationale:** Freezing the core protects AlphaForge's most important property:
  deterministic, mathematically correct reconstruction. Optional improvements can
  be added around the core, but the core itself must remain stable so that
  AlphaForge can become a reliable reference implementation for deterministic
  post-processing of AI-generated assets.

## ADR-014: Public API Freeze

- **Status:** Accepted
- **Context:** AlphaForge's public API has reached a stable state after completing
  the image loading, validation, color science, alpha reconstruction, foreground
  reconstruction, cleanup, PNG export, and pipeline orchestration milestones.
  `ADR-013: Core Freeze` froze the mathematical reconstruction engine; this ADR
  records the companion decision to freeze the public API surface that exposes
  the core to consumers.

  The public API is the boundary through which downstream users depend on
  AlphaForge. Without a frozen public API, the deterministic guarantees of the
  core cannot be relied upon across releases. A clear stability contract is
  required so that production pipelines can safely integrate AlphaForge and so
  that future contributors understand what may and may not change.

- **Decision:**

  - The public API boundary is frozen as declared in `API.md`.
  - Only exports listed in `API.md` and re-exported from the package root
    (`src/index.ts`) are **Public**.
  - Public function signatures, return types, and the error contract are covered
    by the stability contract.
  - The frozen public API includes the functions, types, options, and error
    classes documented in `API.md`.
  - Internal helpers, module file paths, directory structure, and error message
    strings remain **Internal** and may change without notice.
  - Future visual improvements, background inference, edge-aware refinements,
    and other optional enhancements must be implemented as composable layers
    outside the frozen core API.

- **Semantic Versioning Expectations:**

  - Until `v1.0.0`, the public API is frozen as part of the Core Freeze
    milestone. Necessary corrections to demonstrable defects may still occur
    under the `v0.x` line.
  - This freeze applies to the existing public API surface documented at the
    time of the Core Freeze. New optional public modules or functions may be
    added as compatible extensions under the `v0.x` line when explicitly
    authorized by a later accepted ADR, provided they do not modify the frozen
    core API or alter existing public API behavior.
  - After `v1.0.0`, the project follows Semantic Versioning:
    - Patch releases may fix bugs without changing public API behavior.
    - Minor releases may add compatible public API surface area.
    - Major releases are required for breaking changes to Public APIs.

- **Compatible Changes:**

  - Adding new public functions, types, or options.
  - Adding new optional fields to existing options objects.
  - Broadening accepted input ranges where previously undefined.
  - Adding new error subclasses that inherit from existing public errors.
  - Adding new optional modules that depend on the frozen core.

- **Breaking Changes:**

  - Removing or renaming public functions, types, or options.
  - Changing the type, cardinality, or required status of existing public
    function parameters.
  - Changing the structure, semantics, or valid ranges of public return types.
  - Changing the public error contract beyond adding documented optional
    properties.
  - Altering the deterministic output of existing public functions.

- **Future Extension Strategy:**

  - Optional refinements, such as background inference or edge-aware filters,
    will be introduced as new public functions or modules that operate on core
    outputs.
  - Refinement layers must remain opt-in and must not alter the deterministic
    output of existing core functions.
  - New modules may depend on the frozen core but may not modify it.
  - A future **Refinement** subsystem may consume deterministic core output and
    apply optional visual improvements. It must be layered above the core, not
    embedded inside it.

- **Relationship to ADR-013:**

  - `ADR-013` freezes the mathematical reconstruction engine.
  - `ADR-014` freezes the public API that exposes the engine.
  - Together they establish that both the deterministic behavior and the
    contract through which consumers access it are stable.

- **Rejected Alternatives:**

  - **Declaring the core frozen without a public API contract:** Rejected
    because external consumers need a clear, documented boundary to rely on.
  - **Freezing only function signatures while allowing return type changes:**
    Rejected because the stability contract must cover signatures, return types,
    and error behavior.
  - **Allowing refinements inside the core API:** Rejected because it would
    couple optional visual improvements to the stable contract and risk breaking
    changes for production pipelines.
  - **Committing to zero changes before v1.0.0:** Rejected because the project
    must retain the ability to fix demonstrable mathematical defects during the
    pre-1.0 stabilization window.

- **Consequences:**

  **Positive:**

  - Consumers can depend on the public API for production pipelines.
  - Refactoring and extension can proceed without destabilizing existing users.
  - The separation between core and optional layers is explicit and
    enforceable.
  - Release versioning becomes predictable and communicable.

  **Negative:**

  - Future improvements that require public API changes must go through a
    deliberate design and versioning process.
  - The public surface must be maintained carefully across releases.
  - Pre-1.0 corrections must be clearly justified as defect fixes rather than
    feature work.

- **Rationale:** Freezing the public API completes the Core Freeze by giving
  downstream users a stable contract. It protects AlphaForge's determinism and
  correctness guarantees at the boundary where consumers interact with the
  library, while still allowing the project to grow through optional, composable
  extension layers.

## ADR-015: Refinement Layer Architecture

- **Status:** Accepted
- **Context:** AlphaForge Core Freeze v0.9.0 completed the deterministic
  reconstruction engine and froze the public API. The current pipeline requires
  callers to provide the background colors used to render the two observations.
  In practice, AI-generated images often use backgrounds that differ slightly
  from the requested colors, making automatic background detection a desirable
  convenience feature. Before adding such a feature, the project needs a clear
  architectural boundary that preserves the frozen core while allowing optional,
  deterministic analysis to operate on input images.
- **Decision:**
  - Introduce a new optional top-level module at `src/refinement/`.
  - The Refinement layer sits above the frozen core and below the Public API.
  - The first refinement capability is deterministic background analysis
    exposed as `analyzeBackground(image)`. The detailed specification is
    maintained in `docs/specifications/background-analysis.md`.
  - `analyzeBackground()` performs deterministic statistical analysis on image
    borders. It is not machine-learning inference, segmentation, or heuristic
    guessing.
  - The initial analysis strategy is `border-mean` only: border sampling,
    linear RGB conversion, variance measurement, edge consistency measurement,
    and a deterministic confidence score.
  - The result model reports success, reliability, and concerns through
    structured fields (`background`, `variance`, `range`, `confidence`,
    `isReliable`, `concerns`).
  - No public refinement error hierarchy is introduced in the first milestone.
    Errors are represented as concerns in the result model until implementation
    experience justifies a typed error contract.
  - The frozen `reconstructPipeline()` remains unchanged. Callers explicitly
    pass analysis results into the existing pipeline if they choose to use them.
  - No `refineAndReconstructPipeline()` wrapper is introduced at this stage.
  - Future strategies such as border-median, histogram clustering, edge
    refinement, halo reduction, and color decontamination may be added later as
    separate optional strategies under `src/refinement/`.
- **Rejected Alternatives:**
  - **Modifying `reconstructPipeline()` to accept optional backgrounds:**
    Rejected because it would change the required status of existing public
    parameters and risk coupling convenience behavior to the frozen pipeline.
  - **Creating `refineAndReconstructPipeline()`:** Rejected because the first
    milestone should demonstrate analysis in isolation. A convenience wrapper
    can be reconsidered after the analysis API has been validated.
  - **Introducing ML-based segmentation:** Rejected because it violates the
    project constitution: no machine-learning inference, deterministic behavior
    is mandatory, and background analysis must be explainable.
  - **Adding refinement error classes before implementation:** Rejected because
    the failure modes and caller expectations are not yet validated by working
    code. A result model with `isReliable` and `concerns` is sufficient for the
    first iteration.
- **Consequences:**
  **Positive:**
  - The frozen reconstruction engine and public API remain untouched.
  - Background analysis is isolated in a dedicated, independently testable
    module.
  - The API naming (`analyzeBackground`) communicates deterministic analysis,
    not probabilistic inference.
  - Future refinement strategies can be added without modifying the core.
  - Callers retain full control over whether to trust and use the analysis
    results.

  **Negative:**
  - Users must manually pass analyzed background colors into the existing
    pipeline until a convenience wrapper is added later.
  - The result model is intentionally simple and may need refinement as more
    strategies are introduced.

- **Rationale:** A dedicated Refinement layer preserves the Core Freeze while
  providing a clear extension point for deterministic, explainable analysis.
  Starting with a minimal `border-mean` strategy and a result model keeps the
  change small, observable, and aligned with the project's determinism and
  explicitness principles.

## ADR-016: Refinement Quality Enhancement — Phase 8.7.4

- **Status:** Accepted
- **Context:** Phase 8.7.4 (Milestone 8.7) aims to improve reconstructed
  transparent image quality without modifying the frozen reconstruction core
  (`reconstructAlpha`, `reconstructForeground`, and the default
  `reconstructPipeline`). The milestone introduced two classes of improvements:
  better background color estimation from input observations, and cleanup of the
  reconstructed foreground edges. Before implementation, the project needed to
  decide where each improvement belongs architecturally, what algorithms are
  acceptable under the constitution, and how the public API surface should evolve.
- **Decision:**
  - Extend the existing `src/refinement/` module for input-side analysis and the
    existing `src/cleanup/` module for output-side refinement. Do not introduce
    a separate `src/post-processing/` module.
  - Add `border-median` and `histogram-peak` strategies to `analyzeBackground()`
    as pluggable, deterministic estimators. The default strategy remains
    `border-mean` so existing behavior is unchanged.
  - Add an optional `alphaMask` field to `BackgroundAnalysisOptions` so callers
    can perform a two-pass workflow: reconstruct an initial alpha, then refine
    the background estimate by excluding foreground pixels from the border.
  - Add `decontaminateForeground()` to `src/cleanup/` and expose it through the
    cleanup pipeline as an optional `colorDecontamination` stage. The stage
    requires a foreground image and uses the cleaned alpha channel to gate the
    correction.
  - Use a subtraction-based color-decontamination model:
    ```
    attenuation = max(0, 1 - distance(F, B) / distanceThreshold)
    F' = clamp(F - strength * alpha * (1 - alpha) * B * attenuation, 0, 1)
    ```
    The `alpha * (1 - alpha)` term gates the correction to semi-transparent edge
    pixels, and the attenuation term preserves real foreground colors that are
    far from the background color.
  - Keep the frozen reconstruction core unchanged. All new features are
    optional and sit above or beside the core.
  - Add property-based and regression tests for every new capability, including
    synthetic golden-image regression fixtures for flat background, noisy
    background, transparent edges, glow/particle edges, and thin detail edges.
- **Rejected Alternatives:**
  - **Creating a new `src/post-processing/` module:** Rejected because it would
    fragment the output-side refinement responsibility. Cleanup already owns
    deterministic alpha refinement; extending it to include foreground color
    decontamination keeps the architecture cohesive.
  - **Projection-based color decontamination:** Rejected because projecting
    foreground colors onto a plane away from the background color can
    arbitrarily distort real foreground colors. The subtraction-based model with
    distance attenuation is simpler and preserves legitimate foreground colors.
  - **Applying decontamination to fully transparent or fully opaque pixels:**
    Rejected because those pixels are either invisible or already solid. The
    alpha gating term restricts the correction to the semi-transparent halo
    region.
  - **Exposing `alphaMask` as a standalone public type or function:** Rejected
    for the first iteration. The mask is accepted as an inline option so the
    two-pass workflow can be validated before deciding whether a higher-level
    wrapper is warranted.
  - **Modifying `reconstructPipeline()` to accept an optional mask or
    decontamination configuration:** Rejected because it would couple the frozen
    pipeline to optional Refinement/Cleanup details. Callers compose the new
    stages explicitly.
- **Consequences:**
  **Positive:**
  - The frozen reconstruction core remains unchanged and mathematically
    correct.
  - Background estimation is more robust to foreground objects touching the
    border and to noisy/textured backgrounds.
  - Foreground edges can be cleaned of background color spill without machine
    learning or heuristic chroma-keying.
  - All new features are optional, deterministic, and covered by tests.
  - The architecture remains consistent: input analysis in Refinement, output
    refinement in Cleanup.

  **Negative:**
  - The two-pass workflow requires callers to orchestrate reconstruction and
    analysis manually. A convenience wrapper may be added later if the pattern
    proves valuable.
  - The `colorDecontamination` strength and distance-threshold defaults are
    calibrated for common cases; callers may need to tune them for unusual
    backgrounds.

- **Rationale:** Extending the existing Refinement and Cleanup layers keeps the
  architecture coherent while the new algorithms respect the project's
  deterministic, explainable, and non-ML constraints. The alpha-gated, distance
  attenuated decontamination model is a conservative, mathematically transparent
  first step for halo reduction.

## ADR-017: Deterministic Transparent Border Cropping

- **Status:** Accepted
- **Context:** Milestone 8.7.5 asks for an optional post-processing capability
  that removes unnecessary transparent margins from reconstructed assets before
  PNG export. The feature must be deterministic, pixel-perfect, opt-in, and
  must not modify the frozen reconstruction core. Two implementation questions
  had to be resolved: where the capability belongs in the architecture, and
  whether to use Sharp's existing `trim` function or a pure scan.
- **Decision:**
  - Introduce a new top-level module at `src/trim/` with responsibility for
    deterministic transparent-border cropping.
  - Expose a public function `trimTransparentBorders({ alpha, foreground,
alphaThreshold })` that returns the cropped alpha, cropped foreground, and
    an integer-pixel `TrimRect`.
  - Wire the function into `reconstructPipeline()` through an optional `trim`
    field. When `trim` is present, the pipeline applies it after cleanup (or
    after reconstruction if cleanup is omitted) and returns the crop rectangle
    in `ReconstructPipelineResult.crop`.
  - Implement the bounding-box detection as a pure `Float32Array` scan over the
    alpha channel. Do not use Sharp's `trim` operation.
  - Use `alphaThreshold` as the option name. The default value is `0.001`.
    Pixels with alpha strictly greater than the threshold are visible; all
    others are treated as transparent margins. Callers may set `alphaThreshold:
0` for mathematically exact behavior.
  - When no pixel exceeds the threshold, throw a typed `TrimError` explaining
    that no visible pixels exist. Do not silently return a 1×1 transparent
    image.
- **Rejected Alternatives:**
  - **Extending `src/cleanup/` to include cropping:** Rejected because the
    cleanup specification explicitly forbids non-reversible geometry changes.
    Cropping changes geometry; keeping it separate preserves cleanup's scope.
  - **Integrating cropping into `exportPng()`:** Rejected because export is the
    encoding boundary and its specification forbids post-processing. Combining
    geometry transformation with PNG encoding would also prevent callers from
    reusing the cropped alpha/foreground outside the file write.
  - **Using Sharp's `trim()` operation:** Rejected because it operates on the
    final encoded RGBA buffer and would require a round-trip through sRGB
    quantization. A pure scan preserves the exact linear alpha and foreground
    values, is trivially inspectable, and avoids coupling geometry to the image
    IO dependency.
  - **Returning a 1×1 transparent image for fully-transparent inputs:**
    Rejected because silently discarding the original canvas size is surprising
    and makes debugging harder. A typed error keeps behavior explicit.
  - **Using an `enabled` flag inside a `trim` object:** Rejected because the
    presence of the option itself is sufficient to opt in. The simpler
    `trim?: TrimTransparentBordersOptions` keeps the API minimal.
- **Consequences:**

  **Positive:**

  - The frozen reconstruction core and the existing export module remain
    unchanged.
  - Transparent-border cropping is isolated in a dedicated, independently
    testable module with a single responsibility.
  - The pure scan guarantees determinism and preserves all visible pixels.
  - The crop rectangle is exposed, enabling callers to audit the geometry
    change.

  **Negative:**

  - A new module adds a small amount of project surface area.
  - Callers who want trimming must either use `reconstructPipeline({ trim: {} })`
    or call `trimTransparentBorders()` explicitly before `exportPng()`.

- **Rationale:** A dedicated Trim module is the cleanest architectural boundary
  for a geometry-changing optional feature. The pure alpha-channel scan aligns
  with AlphaForge's determinism, precision, and explicit-error principles, and
  the `alphaThreshold` semantics are simple to document and test.

## ADR-018: Benchmark Framework Architecture

- **Status:** Accepted
- **Context:** Milestone 8.9 requires a quantitative benchmark framework to
  measure reconstruction and refinement quality. The public API and the
  reconstruction core are frozen. The benchmark framework must not destabilize
  either, and it must be reusable by the future CLI without introducing tight
  coupling to manual validation workflows or internal scripts.
- **Decision:**
  - Benchmarks live as a top-level evaluation layer in `benchmarks/`, not inside
    `src/`.
  - Benchmark definitions are JSON manifests stored in `benchmarks/datasets/`.
  - Benchmark metrics are implemented as `.mjs` modules in `benchmarks/metrics/`
    and share a deterministic contract defined in `benchmarks/metrics/types.mjs`.
  - The benchmark runner is implemented in `benchmarks/runners/run.mjs` and
    consumes only the public API and the manifest files.
  - The framework does not add new public API exports or modify the frozen core.
  - The future CLI will delegate to the benchmark runner rather than re-implement
    benchmarks.
  - Synthetic fixtures are generated deterministically and their outputs are
    gitignored. Real AI-generated assets are also gitignored.
- **Rejected Alternatives:**
  - **Embedding benchmarks inside `src/`:** Rejected because it would blur the
    boundary between the library and evaluation tooling, and would force the
    benchmarks to be built as part of the public package.
  - **Exposing benchmarks as a public API module:** Rejected because the benchmark
    framework is an internal evaluation tool, not a user-facing production
    feature. Adding public API surface for it would require stability guarantees
    that are not justified at this stage.
  - **Reusing `validation/workflows/` as a library:** Rejected because validation
    workflows are designed for manual, human-in-the-loop QA. Coupling them to
    automated benchmarks would make both harder to evolve independently.
  - **Using YAML or TOML for manifests:** Rejected because JSON is natively
    supported by Node.js, requires no new dependencies, and is sufficient for the
    manifest structure.
- **Consequences:**
  **Positive:**
  - The frozen core and public API remain untouched.
  - Benchmarks can be developed, tested, and run independently from the library.
  - The future CLI can delegate to the runner without importing benchmark
    internals.
  - Manifests are version-controlled, diff-friendly, and deterministic.
    **Negative:**
  - Benchmark code is not type-checked by the main `tsconfig.json`.
  - The runner must be implemented as plain JavaScript modules so it can run
    without a build step.
  - Real asset suites require users to populate assets locally before running.
- **Rationale:** A top-level, manifest-driven benchmark framework keeps the
  frozen core and public API stable while providing a clear, deterministic, and
  CLI-friendly evaluation layer. JSON manifests and `.mjs` metric modules avoid
  new dependencies and keep the system simple.

## ADR-019: Benchmark Fixture Generation Architecture

- **Status:** Accepted
- **Context:** Milestone 8.9 Phase 3 needs deterministic synthetic fixtures
  with exact ground truth to evaluate reconstruction quality. Three questions
  had to be resolved: where the fixture generator belongs, whether fixture
  outputs or generator code is the committed source of truth, and how the
  dataset manifest stays consistent with the fixture set. The benchmark
  framework must remain a self-contained top-level layer (ADR-018), the public
  API and the frozen core must not change, and generation must be deterministic
  with no randomness.
- **Decision:**
  - Fixture generation is owned by the benchmark framework in
    `benchmarks/fixtures/generators/`. It is not moved into `scripts/`, which
    remains reserved for generic developer utilities.
  - Committed fixture definitions (JSON files under
    `benchmarks/fixtures/synthetic/<category>/`) are the single source of
    truth. Each definition declares dimensions, linear RGB backgrounds,
    deterministic shape parameters, foreground color, difficulty, and a
    `purpose` label identifying the quality dimension it evaluates.
  - Generated assets (observation PNGs and ground-truth PNGs) are written to
    the gitignored `benchmarks/reconstruction/synthetic/` and
    `benchmarks/reconstruction/expected/` directories.
  - `benchmarks/datasets/synthetic.json` is a derived artifact regenerated from
    the fixture definitions. It is committed for CI and CLI use but must not be
    edited by hand.
  - All generation happens in linear RGB. The observations are produced with
    the forward Porter-Duff "over" compositing equation `C = αF + (1 - α)B`,
    the exact model the reconstruction inverts. sRGB encoding happens only at
    the PNG boundary via the public `linearToSrgb` API.
  - The generator consumes only the public API (`dist/index.js`), `sharp`, and
    Node built-ins. It never imports from `src/`, `validation/`, or `scripts/`.
  - Optional deterministic `contamination` may deviate the observations from
    the clean composite (for example, color-spill on semi-transparent edge
    pixels). Ground truth always remains the clean alpha and foreground.
  - Seeded "noise" fixtures derive their values from a deterministic integer
    hash of pixel coordinates and a fixed seed. No randomness is used.
  - 8-bit PNG encoding quantizes stored ground truth to 1/255 steps. This is
    the same precision limit real assets have and is documented as the fixture
    format limitation.
- **Rejected Alternatives:**
  - **Placing the generator in `scripts/`:** Rejected because the benchmark
    framework must be self-contained (ADR-018). Benchmark-specific generation
    logic belongs to the framework, while `scripts/` stays a home for generic
    developer utilities.
  - **Committing generated assets:** Rejected because it grows the repository
    and creates stale-artifact risk. Committing the definitions and generator
    code keeps reproducibility without binary churn.
  - **Hand-maintained dataset manifest:** Rejected because the manifest would
    drift from the fixture definitions. Regenerating it from definitions keeps
    a single source of truth.
  - **Compositing in sRGB:** Rejected because the reconstruction mathematics
    operate in linear RGB (ADR-009, alpha reconstruction specification).
    Compositing in sRGB would produce observations that do not match the
    model, invalidating the ground truth.
  - **Importing `src/` internals or validation workflows:** Rejected because
    the framework must stay independent from the library internals and manual
    QA workflows, and validation logic must not be reused as benchmark logic.
- **Consequences:**
  **Positive:**
  - Fixtures have exact mathematical ground truth by construction.
  - The framework remains self-contained, deterministic, and independent of
    `scripts/` and `validation/`.
  - The dataset manifest can never diverge from the fixture definitions.
  - The frozen core and public API remain untouched.
    **Negative:**
  - Generation requires a built `dist/` because it consumes the public API.
  - PNG byte identity is guaranteed only within the same environment and
    `sharp` version; cross-version byte stability is not promised.
  - Ground truth is stored at 8-bit precision, matching real assets but not
    exact linear float precision.
- **Rationale:** Owning generation inside the benchmark framework preserves the
  ADR-018 independence guarantees, keeps a single source of truth in the
  definitions, and produces reproducible ground truth with no new dependencies
  and no public API changes.

## ADR-020: Benchmark Execution and Report Architecture

- **Status:** Accepted
- **Context:** Phase 3.2 (Milestone 8.9) completes the benchmark runner
  execution architecture introduced in Phase 1: it runs each synthetic case
  through the frozen public API, computes the registered metrics, and produces
  a report that a future golden regression layer (Phase 3.3, "Benchmark
  Stability Layer") and the future CLI (Milestone 9) can consume. Several
  stable decisions had to be recorded: how the runner reaches the public API,
  how a report is structured so golden comparison ignores environment noise,
  how failures are reported without aborting a suite, and whether the
  background estimation error metric should be activated.
- **Decision:**
  - All AlphaForge public API access in the runner is confined to one module,
    `benchmarks/runners/alphaforge-adapter.mjs`, which imports only
    `dist/index.js` and re-exposes `VERSION`, `loadImage`, `srgbToLinear`,
    and `reconstructPipeline`. No other runner module imports the public
    package boundary.
  - The runner executes cases through the public `reconstructPipeline` with
    the declared backgrounds. Ground truth is decoded through the public API
    (`loadImage` and `srgbToLinear`); the runner never imports fixture
    definitions, generators, `src/`, `validation/`, or `scripts/`.
  - A report is a deterministic JSON object with two blocks:
    - `results` — suite metadata, per-case statuses, and metric scores. This
      is the only section golden regression compares; it contains no
      environment-dependent data.
    - `execution` — informational metadata (AlphaForge version, Node version,
      platform, architecture). Never considered when comparing baselines.
  - Reports contain no timestamps, wall-clock data, or absolute paths. File
    references in error entries are rendered relative to the manifest
    directory. Repeated runs of the same suite on the same environment
    produce byte-identical reports.
  - Case statuses are `disabled`, `passed`, `qualitative`, and `failed`.
    Failures are collected as structured per-case errors with a stable `code`
    and the runner continues; the CLI exits with a non-zero code when any case
    fails.
  - The `background-estimation-error` metric is intentionally not registered.
    It requires estimated background colors in the metric context, which the
    runner does not provide. It will be activated together with refinement
    integration in a later phase, not prematurely.
  - The runner is importable (`runBenchmarkSuite`) so the future CLI delegates
    to it instead of re-implementing benchmarks.
- **Rejected Alternatives:**
  - **Spreading public API imports across runner modules:** Rejected because it
    would make the framework's public API surface implicit and hard to audit.
    A single adapter makes the dependency explicit and testable.
  - **Including environment data in the golden-compared block:** Rejected
    because golden regression must compare scores, not execution context.
    Separating `results` from `execution` keeps baselines environment-free.
  - **Including timestamps in reports:** Rejected because it would break
    byte-identical reproducibility, which is the basis of the deterministic
    regression guarantees.
  - **Failing the whole suite on the first case error:** Rejected because one
    broken fixture would hide the results of every other case. Per-case error
    collection keeps reports complete while still failing the runner exit
    status.
  - **Activating the background estimation error metric now:** Rejected because
    the metric contract requires estimated backgrounds that the runner cannot
    yet supply. Premature activation would produce meaningless scores.
- **Consequences:**
  **Positive:**
  - The frozen core and public API remain untouched; the framework consumes
    only `dist/index.js`.
  - Reports are deterministic, environment-independent in the `results` block,
    and ready for golden regression and CI without normalization.
  - Public API usage is auditable in a single adapter module.
  - The future CLI can import the runner and delegate benchmark execution.
  - Failure behavior is explicit and never silently swallows defects.

  **Negative:**
  - Reports require a built `dist/` because the runner consumes the public
    API.
  - The report schema is a new committed contract that must be versioned when
    it changes (`benchmarkVersion`).

- **Rationale:** A single adapter keeps the framework's public API dependency
  explicit, and a report split into deterministic `results` and informational
  `execution` blocks makes golden regression straightforward without
  environment noise. Per-case error handling and explicit statuses preserve
  determinism while keeping failures visible. Postponing background estimation
  error honors the metric contract until the runner can supply the required
  context.

## ADR-021: Golden Regression and Benchmark Stability Architecture

- **Status:** Accepted
- **Context:** Phase 3.3 (Milestone 8.9) transforms the benchmark framework
  from an execution system into a regression protection system. The purpose is
  no longer to evaluate whether AlphaForge works; the runner already measures
  that. The purpose is to detect quality regressions when reconstruction
  algorithms evolve. AlphaForge requires deterministic quality regression
  protection without freezing implementation details: baselines must detect
  meaningful degradation while remaining insensitive to environment noise and
  floating-point identity. The benchmark framework remains an external
  evaluation layer (ADR-018/019/020): it consumes only the public API, never
  imports `src/`, and must never influence runtime behavior.
- **Decision:**
  - Golden regression compares metric outputs only. It does NOT compare:
    - generated PNG files;
    - complete benchmark reports;
    - execution metadata;
    - timestamps;
    - machine information;
    - runtime performance.
  - It compares metric values against recorded baselines under acceptable
    tolerances.
  - Golden baselines live in `benchmarks/golden/` as committed JSON files
    derived from real benchmark reports. Values are never hand-invented: the
    extractor in `benchmarks/regression/extract.mjs` derives a baseline from
    the `results` block of a report produced by the Phase 3.2 runner.
  - Golden files contain only stable comparison data. They never contain
    environment information, paths, timestamps, or execution metadata.
  - Golden files use the exact metric names emitted by the report
    (`alpha-accuracy`, `edge-preservation`, `halo-reduction`). There is no
    mapping layer between golden names and report names.
  - Scores are stored rounded to 4 decimal places (for example `0.9978`, never
    `0.99783472837482`). The goal is regression detection, not floating point
    identity.
  - Per-metric default tolerances are defined in
    `benchmarks/regression/thresholds.mjs` and are baked into the golden file
    at extraction time:
    - `alpha-accuracy`: tolerance `0.005`;
    - `edge-preservation`: tolerance `0.01`;
    - `halo-reduction`: tolerance `0.01`.
      These defaults reflect the 8-bit PNG quantization noise (1/255 steps) of
      the fixture format (ADR-019) and small platform differences in metric
      evaluation. Per-case overrides are allowed when a case requires a tighter
      or looser band.
  - A comparison classifies every golden metric entry into one of three
    states, where `baseline` is the stored score, `tolerance` the accepted
    degradation, and `warningMargin` the additional degradation band below the
    acceptance line (`warningMargin` defaults to the metric tolerance):
    - **PASS** — `actual >= baseline - tolerance`. Example: baseline `0.990`,
      tolerance `0.005`, accepted `>= 0.985`, actual `0.991`.
    - **WARNING** — `baseline - tolerance - warningMargin <= actual <
baseline - tolerance`. Example: baseline `0.990`, tolerance `0.005`,
      warning band `[0.980, 0.985)`, actual `0.982`. WARNING is **advisory
      only**: it indicates a degradation requiring review, but it does not
      block CI.
    - **FAIL** — `actual < baseline - tolerance - warningMargin`. Example:
      baseline `0.990`, tolerance `0.005`, actual `0.960`.
  - The comparison result is a deterministic object with a `status` of
    `passed`, `warning`, or `failed`, plus structured `regressions` (FAIL
    entries) and `warnings` (WARNING entries) carrying `case`, `metric`,
    `baseline`, `actual`, and `delta`.
  - A golden case missing from the actual report, or a golden metric missing
    from an actual case, is a FAIL: a case or metric that disappeared is a
    regression. Report cases or metrics without a golden entry are
    `unbaselined` and informational only; they never affect the exit status.
  - Metrics with `applicable: false` never enter a golden baseline and are
    excluded from comparison.
  - The comparison engine is deterministic, pure, and independent of `src/`,
    the public API, the fixture generators, and the runner. It imports only
    Node built-ins and sibling regression modules.
  - The CI benchmark command is `pnpm benchmark:test`. It chains the fixture
    generator, the runner, and the regression check so a fresh checkout can
    reproduce the comparison. The command exits with code `1` only when the
    comparison status is `failed`; `warning` and `passed` exit with code `0`.
    The GitHub Actions workflow runs this command in a dedicated `benchmarks`
    job and uploads the generated reports as artifacts, so a quality
    regression fails CI deterministically.
  - Performance regression is explicitly out of scope for golden regression.
    The `benchmarks/performance/` subsystem is a purely observational, local
    developer tool: it measures the wall-clock execution time of the benchmark
    runner and compares it against the committed official reference baseline
    under multiplicative slowdown limits. It never runs in CI and never
    influences quality evaluation. Quality regression must not be blocked on
    performance baselines.
- **Rejected Alternatives:**
  - **Comparing generated PNG files or full reports:** Rejected because byte
    identity is not guaranteed across environments and sharp versions
    (ADR-019), and report structure is not a quality signal. Metric scores
    under tolerance are the meaningful regression signal.
  - **Storing full-precision scores:** Rejected because excessive precision
    turns environment noise into false regressions. The goal is regression
    detection, not floating point identity.
  - **Translating metric names between golden files and reports:** Rejected
    because a mapping layer adds a second source of truth. Using the real
    report metric names in the golden file keeps the data model identical to
    the report.
  - **Failing CI on WARNING:** Rejected. WARNING is advisory: it flags a small
    degradation for human review but does not block the pipeline. Only FAIL —
    degradation beyond the warning band — blocks CI.
  - **Hand-writing golden baselines:** Rejected because manually invented
    values would not represent the measured quality of the current
    implementation. Baselines must be derived from real reports so a
    legitimate algorithmic improvement raises the baseline through a
    deliberate regeneration workflow.
  - **Mixing performance regression into the golden layer:** Rejected because
    performance is environment-dependent and has different tolerance
    semantics. Quality regression and performance regression must remain
    separate systems.
- **Consequences:**
  **Positive:**
  - The frozen core and public API remain untouched; the framework continues
    to consume only `dist/index.js`.
  - Quality regressions are detected deterministically with an explicit
    tolerance philosophy.
  - Baselines are reproducible, derivable, and diff-friendly.
  - The comparator is pure and independently testable.
  - WARNING and FAIL semantics give reviewers a graded signal without
    interrupting CI for small drift.

  **Negative:**
  - The golden baseline is only as current as the last deliberate regeneration;
    regenerating it must remain an explicit, reviewed action.
  - Default tolerances are calibrated for the synthetic suite; real-asset
    suites may need recalibration when they are added.
  - The `benchmark:test` command requires a built `dist/` and regenerates
    fixtures, so it is heavier than a unit test command.

- **Rationale:** Comparing rounded metric values under explicit tolerances
  gives AlphaForge deterministic regression protection that is insensitive to
  environment noise, respects the ADR-018/019/020 boundaries, and does not
  freeze implementation details. A pure comparator, a derived baseline, and a
  graded PASS/WARNING/FAIL model keep the system simple, auditable, and
  aligned with the project's determinism and reliability principles.

## ADR-022: Benchmark Performance Baseline

- **Status:** Accepted
- **Context:** Milestone 8.9 Phase 3.3 added a performance baseline subsystem to the benchmark framework. The golden regression (ADR-021) compares metric scores for quality regression but explicitly excludes performance concerns because "performance is environment-dependent and has different tolerance semantics." A separate, purely observational performance baseline was needed to detect wall-clock regressions in the benchmark runner without influencing quality evaluation or CI.
- **Decision:**
  - Add a performance baseline subsystem in `benchmarks/performance/` as a purely local, observational tool.
  - The subsystem measures wall-clock execution time of the benchmark runner via an optional timing callback that never modifies benchmark execution, deterministic reports, or golden regression results.
  - Acceptable slowdown limits are multiplicative: WARNING at 2×, FAIL at 3× over the committed reference baseline.
  - The official reference baseline (`benchmarks/performance/synthetic-v1.json`) records execution time on the maintainer's reference environment and must not be routinely regenerated.
  - The performance baseline never runs in CI and never influences quality evaluation or golden regression.
  - Commands: `pnpm benchmark:perf` chains fixture generation, measurement, and comparison.
- **Consequences:**
  - Quality regression and performance regression remain separate systems (ADR-021).
  - Performance measurements are environment-dependent; only FAIL (3× slowdown) indicates a likely algorithmic regression.
  - The baseline is a derived artifact like the golden baseline; regeneration requires explicit, reviewed action.
- **Rationale:** Separating performance from quality regression preserves ADR-021's deterministic, environment-free comparison model while still providing a local tool to detect significant algorithmic slowdowns.

## ADR-023: ReconstructPipeline Cleanup Option Passthrough (API Completeness Correction)

- **Status:** Accepted
- **Context:** The standalone `cleanup()` function (Milestone 7, ADR-016 Phase 4)
  implements five deterministic stages: alpha thresholding, noise removal,
  alpha median filtering, morphological cleanup, and color decontamination. The
  `reconstructPipeline()` orchestrator, however, only forwards three of them
  (`threshold`, `noiseRemoval`, `morphology`). As a result, callers who use
  `reconstructPipeline()` cannot enable the already-implemented
  `alphaMedianFilter` and `colorDecontamination` capabilities: the options are
  silently ignored by the pipeline. Several published examples
  (`examples/cleanup-pipeline`, `examples/color-decontamination`,
  `examples/full-production-workflow`) advertise these stages through
  `reconstructPipeline({ cleanup })`, so the frozen public API surface is
  inconsistent with the implemented cleanup capabilities.

  Milestone 9 introduces a command-line interface whose primary
  `reconstruct` command must expose cleanup options (including median
  filtering and color decontamination) through the mandated single
  `reconstructPipeline()` entry point. The CLI must not bypass the pipeline or
  duplicate reconstruction logic. Closing the passthrough gap is therefore
  required before the CLI can deliver its documented feature set.

- **Decision:**
  - Extend `ReconstructPipelineCleanupOptions` in `src/pipeline/pipeline-types.ts`
    with two new optional fields that reuse the existing cleanup option types:
    - `alphaMedianFilter?: AlphaMedianFilterOptions`;
    - `colorDecontamination?: ColorDecontaminationOptions`.
  - Forward both options to `cleanup()` in
    `src/pipeline/reconstruct-pipeline.ts` alongside the existing three stages.
  - The pipeline already supplies the reconstructed foreground to `cleanup()`,
    so color decontamination receives the input it requires without any new
    plumbing.
  - This change is an **API completeness correction**, not a redesign. It
    exposes capabilities that are already implemented, tested, and documented
    by `cleanup()`.
  - No reconstruction algorithm, mathematical formula, cleanup implementation,
    existing default, or existing behavior is modified. The Core Freeze
    (ADR-013) and Public API Freeze (ADR-014) are preserved: the new fields are
    optional compatible additions explicitly permitted by ADR-014's
    "Compatible Changes" list ("Adding new optional fields to existing options
    objects").
- **Rejected Alternatives:**
  - **Having the CLI compose `cleanup()` outside `reconstructPipeline()`:**
    Rejected because it would bypass the single pipeline entry point mandated
    by the architecture, duplicate orchestration logic, and run cleanup twice
    when options mix pipeline-supported and standalone stages.
  - **Deferring median filtering and color decontamination from the CLI:**
    Rejected because these capabilities are a core part of the Milestone 9
    objective ("remove noise", "reduce halos", "apply color decontamination").
  - **Rewiring the pipeline to reimplement cleanup stages:** Rejected because
    the pipeline owns orchestration only and must never own algorithms.
- **Consequences:**
  - `reconstructPipeline({ cleanup: { alphaMedianFilter, colorDecontamination } })`
    now behaves as the existing examples advertise.
  - The three drifting examples are corrected to use the actual
    `ColorDecontaminationOptions` shape (a single `background` color).
  - Regression tests prove that pipeline output is unchanged when the new
    options are omitted, and that the pipeline-applied stages equal the
    standalone `cleanup()` result on the same inputs.
  - `API.md` is updated to document the two new optional fields.
- **Rationale:** The frozen pipeline API should not advertise less than the
  capabilities it already composes. A strictly additive passthrough of
  already-implemented options is the smallest correct change that unblocks the
  CLI without touching the frozen reconstruction engine or altering existing
  behavior.

## ADR-024: CLI Architecture

- **Status:** Accepted
- **Context:** Milestone 9 requires an official command-line interface so that
  users can run AlphaForge reconstruction workflows without writing
  JavaScript. The CLI must consume AlphaForge exclusively through the frozen
  public API boundary (`dist/index.js`), must never import internal `src/`
  modules, and must not re-implement or bypass `reconstructPipeline()`. The
  benchmark framework is a separate developer evaluation layer and must not
  become CLI infrastructure. The CLI also needs an argument-parsing approach
  consistent with the project's zero-unnecessary-dependency philosophy.
- **Decision:**
  - The CLI lives in a top-level `cli/` directory, separate from the library
    source tree (`src/`), the benchmark framework (`benchmarks/`), and the
    public API examples (`examples/`).
  - The CLI is a TypeScript package with its own `cli/tsconfig.json` that
    extends the repository root `tsconfig.json` and emits to `cli/dist/`. It is
    compiled by a dedicated `build:cli` script.
  - The CLI consumes AlphaForge **only** through the compiled public entry
    point (`../../dist/index.js` relative to `cli/src`). Runtime imports never
    resolve through `src/`. Type-only references also resolve through
    `dist/index.d.ts`.
  - CLI development therefore depends on the library build artifact: `pnpm
build` must run before `build:cli`, `typecheck:cli`, and CLI integration
    tests. This dependency is documented in `docs/cli.md`.
  - Argument parsing uses Node's built-in `node:util` `parseArgs` with strict
    mode. No new runtime dependencies are introduced (Constitution Article
    XII).
  - The command surface is minimal: `alphaforge reconstruct` (the primary
    workflow), `alphaforge analyze` (deterministic background analysis report),
    and global `--help` / `--version`. No benchmark subcommand is included;
    benchmark infrastructure remains developer tooling only.
  - Exit codes: `0` success, `1` processing/validation/reconstruction/export
    failure, `2` usage errors (unknown flags, missing required options,
    malformed values, violated flag pairing).
  - Errors are rendered as user-facing messages without exposing internal
    implementation details or stack traces. Public error classes are matched by
    their documented `name` property; the `cause` chain is surfaced at most one
    level.
  - Paired flags are validated strictly: `--background-a` and `--background-b`
    must be provided together, or the CLI returns a usage error (exit `2`).
- **Rejected Alternatives:**
  - **Placing the CLI in `src/cli/`:** Rejected because the CLI is a consumer
    of the library, not part of the library implementation. Keeping it in
    `src/` would compile consumer code into the library build and blur the
    public-API-only boundary.
  - **Using `commander` or `yargs`:** Rejected because the flag surface is
    small, fixed, and fully typed; a new runtime dependency is not justified
    (Constitution Article XII, `CLAUDE.md` dependency policy).
  - **Including a `benchmark` subcommand now:** Rejected because benchmark
    infrastructure is developer tooling isolated from the CLI, and the runner
    is not shipped to npm. Benchmark delegation remains a future option.
  - **Hand-rolled tokenization:** Rejected because `node:util` `parseArgs`
    provides strict, typed, well-tested parsing with zero dependencies.
- **Consequences:**
  - The library `dist/` remains purely the library artifact; the CLI ships its
    own `cli/dist/`.
  - The CLI's public-API-only boundary is auditable and enforced by an
    import-boundary test.
  - Zero new runtime dependencies.
  - CI builds the library before linting, building, and type-checking the CLI
    because the CLI's type graph resolves through `dist/index.d.ts`.
- **Rationale:** A top-level consumer directory, a single public entry point,
  strict flag validation, and a zero-dependency parser keep the CLI aligned
  with AlphaForge's determinism, explicitness, and simplicity principles while
  preserving the Core Freeze and the benchmark isolation boundary.
