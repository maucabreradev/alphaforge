# ADR.md

# Architecture Decision Records

This document contains lightweight records of accepted architectural decisions for AlphaForge.

Only accepted decisions are recorded here. Proposals and discussions should happen in issues or pull requests before an ADR is added.

## Index

| Number  | Title                                                                | Status   |
| ------- | -------------------------------------------------------------------- | -------- |
| ADR-001 | Use TypeScript with strict mode                                      | Accepted |
| ADR-002 | Use pnpm as package manager                                          | Accepted |
| ADR-003 | Use Vitest as test runner                                            | Accepted |
| ADR-004 | Use ESLint for static analysis                                       | Accepted |
| ADR-005 | Use Sharp as the image loading backend                               | Accepted |
| ADR-006 | Use RGBA8 as the canonical internal image representation             | Accepted |
| ADR-007 | Use Conventional Commits                                             | Accepted |
| ADR-008 | Use a main/develop/feature branch workflow with squash merge         | Accepted |
| ADR-009 | Use Float32Array and LinearImageData for linear RGB color processing | Accepted |
| ADR-010 | Verification Strategy Using Property-Based Testing                   | Accepted |
| ADR-011 | PNG Export Strategy                                                  | Accepted |
| ADR-012 | Background Validation Before Inference                               | Accepted |
| ADR-013 | Core Freeze                                                          | Accepted |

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
