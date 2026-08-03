# Background Analysis Specification

## AlphaForge Refinement Engine — Phase 8.7.2

**Version:** 0.3.0

**Status:** Implemented and calibrated. This document defines the deterministic
background analysis capability for the AlphaForge Refinement layer.

---

## 1. Abstract

This document specifies the Background Analysis stage of the AlphaForge
Refinement Engine.

Background Analysis is an optional, deterministic capability that analyzes the
border of an input image and estimates the background color used to render it.
The estimated background color is intended to assist callers who invoke the
frozen `reconstructPipeline()`, but the analysis stage does not perform
reconstruction itself, does not modify the reconstruction engine, and does not
make decisions on behalf of the caller.

The first implementation is limited to a deterministic `border-mean` strategy.
Future iterations may introduce additional strategies, but they remain outside
the frozen core.

---

## 2. Conformance

The key words "MUST", "MUST NOT", "REQUIRED", "SHALL", "SHALL NOT", "SHOULD",
"SHOULD NOT", "RECOMMENDED", "MAY", and "OPTIONAL" in this document are to be
interpreted as described in RFC 2119.

Sections explicitly marked **(Normative)** define mandatory behavior.

Sections explicitly marked **(Informative)** provide rationale, examples, future
direction, and non-binding guidance.

---

## 3. Purpose

**(Normative)**

Background Analysis is an optional Refinement layer capability responsible for
analyzing image borders and estimating whether a reliable background color can
be extracted.

It exists to reduce the manual configuration burden on callers by providing a
deterministic, explainable measurement of the background color present in an
observation image.

Background Analysis MUST:

- Operate deterministically on a single input image.
- Report measurements in linear RGB color space.
- Provide confidence and reliability metadata.
- Allow the caller to decide whether the result is trustworthy.

Background Analysis MUST NOT:

- Modify the frozen reconstruction engine.
- Replace `reconstructPipeline()` or alter its behavior.
- Use machine learning, segmentation, object detection, or external services.
- Invent or hallucinate information not present in the image.
- Guess silently when the image does not support a reliable estimate.

---

## 4. Scope

**(Normative)**

Phase 8.7.2 provided the first Background Analysis implementation. Phase 8.7.4
extends the available strategies while keeping the same deterministic sampling,
confidence model, and result structure.

The following capabilities are in scope:

- **Deterministic border sampling** — a configurable border strip is sampled
  from the image perimeter.
- **Linear RGB analysis** — sampled pixels are converted from sRGB to linear
  RGB before any statistical computation.
- **Mean background estimation** — the dominant background color is estimated
  as the mean of the sampled border pixels (`border-mean`).
- **Median background estimation** — the dominant background color is estimated
  as the per-channel median of the sampled border pixels (`border-median`). This
  is more robust to a small number of foreground pixels contaminating the border.
- **Histogram-peak background estimation** — the dominant background color is
  estimated as the mean of the samples in the most populated histogram bin
  (`histogram-peak`). This is useful for noisy or weakly textured backgrounds.
- **Per-channel variance** — population variance is reported for each linear RGB
  channel.
- **Per-channel range** — minimum and maximum values are reported for each
  linear RGB channel.
- **Edge consistency analysis** — the four image edges are compared to detect
  non-uniform backgrounds or foreground intrusion. Edges that are fully excluded
  by an alpha mask are ignored during edge-distance calculation.
- **Alpha-aware sampling** — an optional `alphaMask` can exclude foreground pixels
  from the border samples for a two-pass refinement workflow.
- **Confidence calculation** — a deterministic score in `[0, 1]` summarizing
  the reliability of the estimate.
- **Reliability reporting** — a boolean `isReliable` flag and a list of
  human-readable concerns.

**Supported strategies:** `border-mean` (default), `border-median`, `histogram-peak`.

---

## 5. API Design

**(Normative)**

### 5.1 Input contract

Background Analysis accepts `ImageData` as its sole input:

```ts
function analyzeBackground(
  image: ImageData,
  options?: BackgroundAnalysisOptions,
): BackgroundAnalysisResult;
```

`ImageData` is the canonical decoded image container defined by the IO layer. It
is the correct boundary between IO and analysis because:

- Refinement consumes `ImageData` only. It does not load files, decode formats,
  or manage filesystem paths.
- Paths and file loading are handled by `loadImage()` in the IO layer.
- Synthetic `ImageData` values are the preferred testing approach for
  Background Analysis.
- The `ImageData.path` field is ignored by Refinement and does not affect the
  analysis result.
- Future runtimes (browser, buffer-based, CLI) can all construct `ImageData`
  without changing the analysis contract.

The following alternative input contracts are explicitly rejected:

- `analyzeBackground(path: string)` — would couple Refinement to IO and the
  filesystem.
- `analyzeBackground(source: ImageData | string)` — union type is ambiguous and
  leaks IO concerns into the analysis API.

The input image MUST have `format: "rgba8"` and `channels: 4`. Analyzing other
formats is out of scope for Phase 8.7.2.

### 5.2 Options

```ts
interface BackgroundAnalysisOptions {
  /**
   * Width of the border strip to sample, in pixels.
   * Defaults to the Refinement default border width.
   *
   * Refinement owns this default independently of the Validation layer default;
   * the two modules intentionally do not share a single border-width constant.
   */
  readonly borderWidth?: number;

  /**
   * Analysis strategy.
   * Defaults to "border-mean".
   */
  readonly strategy?: BackgroundAnalysisStrategy;

  /**
   * Number of histogram bins per color channel.
   * Only used when strategy is "histogram-peak". Defaults to 32.
   */
  readonly histogramBins?: number;

  /**
   * Optional alpha mask used to exclude foreground pixels from border sampling.
   * A sample is included when mask(x, y) <= alphaMaskThreshold.
   * The mask must match the image dimensions and contain values in [0, 1].
   */
  readonly alphaMask?: {
    readonly width: number;
    readonly height: number;
    readonly data: Float32Array;
  };

  /**
   * Threshold for the optional alpha mask. Defaults to 0.1.
   */
  readonly alphaMaskThreshold?: number;
}

type BackgroundAnalysisStrategy = "border-mean" | "border-median" | "histogram-peak";
```

### 5.3 Result model

```ts
interface BackgroundAnalysisResult {
  /** Estimated linear RGB background color in [0, 1]. */
  readonly background: readonly [number, number, number];

  /** Strategy used to produce the estimate. */
  readonly strategy: BackgroundAnalysisStrategy;

  /** Per-channel variance in linear RGB. */
  readonly variance: readonly [number, number, number];

  /** Per-channel range (max - min) in linear RGB. */
  readonly range: readonly [number, number, number];

  /** Reliability score in [0, 1]. */
  readonly confidence: number;

  /** Number of pixels sampled. */
  readonly sampleCount: number;

  /** True when the estimate satisfies the reliability criteria. */
  readonly isReliable: boolean;

  /** Human-readable diagnostic concerns. */
  readonly concerns: readonly string[];
}
```

### 5.4 Result model stability

The following fields are stable public API fields and are covered by the public
API stability contract:

- `background`
- `strategy`
- `variance`
- `range`
- `confidence`
- `sampleCount`
- `isReliable`

The `concerns` field is diagnostic only. The exact strings inside `concerns`
are not part of the API compatibility contract and may change without notice.

---

## 6. Non-Goals

**(Normative)**

The following are explicitly out of scope for Phase 8.7.2:

- Machine-learning segmentation.
- AI models or trained weights.
- Object detection or semantic image understanding.
- Automatic foreground extraction.
- Automatic masking.
- Full-image background reconstruction.
- Gradient background solving.
- Halo removal.
- Edge refinement.
- Color decontamination.
- Multi-background decomposition.
- Transparent pixel inference.

These capabilities may be considered in future Refinement milestones, but they
are not part of the first Background Analysis implementation.

---

## 7. Architectural Constraints

**(Normative)**

Background Analysis is subject to the following architectural constraints:

- It MUST be implemented inside the `src/refinement/` module.
- It MUST remain above the frozen reconstruction core.
- It MUST produce analysis information only; it MUST NOT control reconstruction
  decisions.
- It MUST NOT modify `src/reconstruction/`, `src/pipeline/`, or the public
  API surface frozen at v0.9.0.
- `reconstructPipeline()` MUST remain unchanged.
- The Porter-Duff alpha reconstruction equations MUST remain unchanged.
- The symmetric foreground reconstruction equations MUST remain unchanged.
- Background Analysis MUST be deterministic: identical input images and
  identical configuration MUST produce identical analysis results.

---

## 8. Relationship to the Frozen Reconstruction Core

**(Normative)**

Background Analysis is an independent optional layer. It does not alter the
frozen reconstruction core in any way.

The frozen core continues to receive background colors through the existing
`ReconstructPipelineOptions.backgroundA` and `ReconstructPipelineOptions.backgroundB`
parameters. The core does not know whether those values were provided manually
or produced by Background Analysis.

Background Analysis does not:

- Change the Porter-Duff alpha reconstruction equations.
- Change the symmetric foreground reconstruction equations.
- Change the linear RGB color conversion boundary.
- Change the validation stage.
- Change the cleanup stage.
- Change the PNG export stage.

---

## 9. Relationship to reconstructPipeline()

**(Normative)**

`reconstructPipeline()` remains the only entry point for reconstruction.

The intended caller flow is:

```
User Application
        │
        ▼
analyzeBackground(imageA)
        │
        ▼
analyzeBackground(imageB)
        │
        ▼
Caller evaluates reliability
        │
        ▼
reconstructPipeline({
  observationAPath,
  observationBPath,
  backgroundA: analyzedA.background,
  backgroundB: analyzedB.background,
})
        │
        ▼
Frozen Core Reconstruction Engine
```

The caller remains responsible for deciding whether the analysis results are
reliable enough to use. Background Analysis only reports measurements; it does
not invoke `reconstructPipeline()` automatically.

---

## 10. Determinism Requirements

**(Normative)**

Background Analysis MUST be deterministic.

For any fixed input image and fixed configuration, the analysis result MUST be
identical across runs on the same implementation.

Determinism is enforced by:

- A fixed, documented pixel sampling order.
- A fixed, documented border selection strategy.
- The IEC 61966-2-1 sRGB transfer function for color conversion.
- Deterministic arithmetic for mean, variance, range, edge comparison, and
  confidence scoring.
- No randomness, no probabilistic sampling, and no external services.

---

## 11. Mathematical Definitions

**(Normative)**

### 11.1 Color representation

All background color values are represented as three-component vectors in
linear RGB space:

```
B = (B_r, B_g, B_b)
```

Each component is a real number in the range `[0, 1]`.

### 11.2 Border selection

The analysis samples a configurable border strip of width `w` pixels from the
image perimeter.

Given an image of width `W` and height `H`, the border region is the union of:

- Top edge: `x ∈ [0, W - 1]`, `y ∈ [0, w - 1]`
- Bottom edge: `x ∈ [0, W - 1]`, `y ∈ [H - w, H - 1]`
- Left edge: `x ∈ [0, w - 1]`, `y ∈ [w, H - w - 1]`
- Right edge: `x ∈ [W - w, W - 1]`, `y ∈ [w, H - w - 1]`

Corner pixels MUST be sampled exactly once.

The effective border width is clamped to a valid range:

```
w_eff = clamp(w, 1, min(floor(W / 2), floor(H / 2)))
```

### 11.3 Sampling order

Pixels MUST be enumerated in deterministic row-major order:

1. Top edge, left to right, `y` increasing.
2. Bottom edge, left to right, `y` increasing.
3. Left edge, excluding corners, top to bottom.
4. Right edge, excluding corners, top to bottom.

### 11.4 Color conversion

Each sampled pixel is converted from normalized sRGB to linear RGB using the IEC
61966-2-1 transfer function:

```
if c_srgb <= 0.04045:
    c_linear = c_srgb / 12.92
else:
    c_linear = ((c_srgb + 0.055) / 1.055)^2.4
```

where `c_srgb` is a normalized `[0, 1]` sRGB channel value.

The alpha channel of the sampled pixels MUST be ignored for Phase 8.7.2.

### 11.5 Mean calculation

For each channel `c ∈ {r, g, b}`:

```
mean_c = (1 / N) * Σ_i sample_c(i)
```

where `N` is the number of sampled pixels.

### 11.6 Median calculation

For each channel `c ∈ {r, g, b}`:

```
sorted_c = sort(sample_c(i))
median_c = sorted_c[(N - 1) / 2]                 if N is odd
median_c = (sorted_c[N/2 - 1] + sorted_c[N/2]) / 2   if N is even
```

### 11.7 Histogram-peak calculation

For the `histogram-peak` strategy:

1. Divide each channel range `[0, 1]` into `B` equal bins (default `B = 32`).
2. For each sample, compute its bin index per channel:
   ```
   b_c = clamp(floor(sample_c * B), 0, B - 1)
   ```
3. Build a 3-D histogram by counting samples per combined bin.
4. Select the bin with the highest count. Ties are resolved by selecting the
   bin with the lowest combined linear index.
5. The estimated background is the per-channel mean of all samples inside the
   peak bin.

### 11.8 Variance calculation

Population variance for each channel:

```
variance_c = (1 / N) * Σ_i (sample_c(i) - background_c)^2
```

where `background_c` is the background estimate produced by the selected strategy.

### 11.9 Range calculation

For each channel:

```
min_c = min_i sample_c(i)
max_c = max_i sample_c(i)
range_c = max_c - min_c
```

### 11.10 Edge comparison

For each of the four edges, a per-channel center value is computed using the
active strategy:

- `border-mean`: the edge mean.
- `border-median`: the edge median.
- `histogram-peak`: the edge mean.

Edges that contain no samples (for example, because an alpha mask excluded all
pixels along that edge) are omitted from the edge comparison. If fewer than two
edges contain samples, the edge distance is defined as `0`.

The edge inconsistency metric is the maximum linear RGB Euclidean distance between
any pair of defined edge centers:

```
edge_distance = max_{i,j} sqrt(
    (center_i_r - center_j_r)^2 +
    (center_i_g - center_j_g)^2 +
    (center_i_b - center_j_b)^2
)
```

### 11.11 Confidence calculation

Confidence is a deterministic score in `[0, 1]` that summarizes the reliability
of the background estimate.

The confidence model is built from normalized metric scores. Each metric is
compared against a tolerance and clamped to `[0, 1]`. The final confidence is
the product of the individual scores.

#### 11.11.1 Variance score

```
varianceScore = clamp(1 - averageVariance / varianceTolerance, 0, 1)
```

where:

```
averageVariance = (variance_r + variance_g + variance_b) / 3
```

#### 11.11.2 Edge score

```
edgeScore = clamp(1 - edgeDistance / edgeTolerance, 0, 1)
```

where `edgeDistance` is the maximum linear RGB Euclidean distance between any
pair of edge centers, as defined in Section 11.10.

#### 11.11.3 Sample score

```
sampleScore = clamp(sampleCount / requiredSampleCount, 0, 1)
```

where `sampleCount` is the number of border pixels sampled and
`requiredSampleCount` is the minimum number of samples considered sufficient
for a reliable estimate.

#### 11.11.4 Final confidence

```
confidence = varianceScore * edgeScore * sampleScore
```

#### 11.11.5 Properties

- No arbitrary weights are used.
- No machine learning is used.
- The model is fully deterministic.
- Each component has a measurable, independent meaning.
- A poor score on any single metric drives the overall confidence down,
  reflecting conservative reliability.
- Future metrics can be added multiplicatively without changing the structure
  of the model.

#### 11.11.6 Threshold calibration

The numeric values were calibrated in Phase 8.7.2 using synthetic image
datasets. The final values are:

| Constant               | Calibrated value |
| ---------------------- | ---------------- |
| `varianceTolerance`    | `0.0002`         |
| `edgeTolerance`        | `0.05`           |
| `requiredSampleCount`  | `100`            |
| `reliabilityThreshold` | `0.85`           |
| `histogramBins`        | `32`             |

These values are internal implementation constants used by all background
analysis strategies. They are not part of the public API stability contract,
are not exported from the package root, and may be revisited in future phases if
additional strategies require different tolerances.

---

## 12. Reliability Philosophy

**(Informative)**

AlphaForge SHOULD fail conservatively. Background Analysis MUST NOT silently
guess when the input image does not support a reliable estimate.

The `isReliable` boolean is derived from the confidence score:

```
isReliable = confidence >= reliabilityThreshold
```

The calibrated threshold is `reliabilityThreshold = 0.85`.

A result is likely reliable when:

- Confidence is high.
- Per-channel variance is low.
- Edge distance is small.
- The sample region is large enough relative to the image size.
- The image border is free of foreground objects.

A result is likely unreliable when:

- Foreground objects touch the border.
- The background has gradients.
- Variance is high.
- Edge means differ significantly.
- The image is very small.
- The sample region contains shadows, reflections, or textures.

The caller decides whether to continue. The analysis layer only reports what it
measures.

---

## 13. Known Limitations

**(Informative)**

The following scenarios are expected to produce unreliable or incorrect
estimates in Phase 8.7.2:

- **Foreground objects touching borders** — the sampled region includes
  foreground pixels.
- **Complex scenes** — cluttered borders make background estimation ambiguous.
- **Textured backgrounds** — high local variance reduces confidence.
- **Shadows** — dark regions near the foreground may be misclassified as
  background.
- **Reflections** — specular effects may contaminate border samples.
- **Gradients** — the uniform-background assumption is violated.
- **Very small images** — the border strip may consume the entire image.
- **Generated assets with inconsistent backgrounds** — AI-rendered backgrounds
  may differ from the requested color or vary across the image.

---

## 14. Future Evolution Roadmap

**(Informative)**

### Phase 8.7.2 — Background Analysis Implementation, Tests and Calibration

Completed in this phase:

- `analyzeBackground()` implementation.
- Deterministic border sampling, linear RGB analysis, and border statistics.
- Variance, edge consistency, and confidence scoring.
- Confidence calibration against synthetic datasets.
- Threshold validation and benchmarking.
- Unit, property-based, and regression tests.
- Input immutability and range/variance invariants.

### Phase 8.7.3 — Documentation and Examples

Completed in this phase:

- Usage examples added to this specification and to `README.md`.
- Recommended workflows documented.
- `API.md` updated to register the public Refinement API.
- Guidance on evaluating `isReliable` and overriding analysis results.

### Phase 8.7.4 — Refinement Quality Enhancement

Completed in this phase:

- `border-median` strategy for robust background estimation.
- `histogram-peak` strategy for noisy or weakly textured backgrounds.
- `histogramBins` option for configurable peak resolution.
- `alphaMask` and `alphaMaskThreshold` options for alpha-aware background sampling.
- Strategy-specific edge comparison, with empty edges omitted from the edge-distance metric.
- Calibration tests for robustness and peak selection.
- Two-pass workflow tests: reconstruct alpha once, then refine background estimates.

### Future Refinement Iterations

- Adaptive sampling based on image size.
- Edge refinement.
- Halo reduction.
- Color decontamination.

---

## 15. Implementation Notes

**(Informative)**

### 15.1 Reusable existing code

The following existing primitives are reused by Refinement:

- `src/color/srgb.ts` — `srgbToLinearChannel()` provides the IEC 61966-2-1
  transfer function.
- `src/io/image-types.ts` — `ImageData` is the canonical input type.

The following existing function is explicitly NOT reused by Refinement:

- `src/validation/background-validation.ts` — `measureBackgroundColor()` is owned
  by the Validation layer and serves a different semantic purpose.

### 15.2 Border sampling ownership

Refinement owns its own internal border sampling implementation for Background
Analysis. It does not reuse `measureBackgroundColor()` from the Validation layer.

The responsibilities are separated as follows:

- **Validation** is responsible for validating declared background colors and
  detecting mismatches between user input and the image.
- **Refinement** is responsible for estimating the possible background color,
  calculating reliability, and providing diagnostic concerns.

The only neutral primitive that Refinement may reuse from outside the
Refinement module is the color conversion utility in `src/color/srgb.ts`.

### 15.3 Created files

The following files were created during implementation:

```
src/refinement/
    background-analysis.ts
    refinement-types.ts
    index.ts
tests/refinement/
    background-analysis.test.ts
    background-analysis-properties.test.ts
    background-analysis-calibration.test.ts
    background-analysis-integration.test.ts
    background-analysis-strategies.test.ts
```

### 15.4 Dependency rules

- `src/refinement/background-analysis.ts` MAY depend on `src/io` and
  `src/color`.
- It MUST NOT depend on `src/validation`, `src/reconstruction`, or
  `src/pipeline`.

### 15.5 Risks

- Threshold calibration may be sensitive to the dataset used.
- The `border-mean` strategy may be skewed by a small number of foreground
  pixels near the border.
- The `border-median` strategy only suppresses contamination when it is below
  50% of the samples; heavy contamination still shifts the estimate.
- The `histogram-peak` strategy depends on the chosen bin count and may produce
  sparse or ambiguous peaks on small borders.
- Border sampling assumptions may fail for a significant portion of real-world
  AI-generated assets.

---

## 16. References

- `ARCHITECTURE.md` — AlphaForge module architecture and dependency rules.
- `ADR.md` — Architecture Decision Records, including ADR-015 Refinement Layer
  Architecture.
- `docs/specifications/alpha-reconstruction.md` — Porter-Duff alpha
  reconstruction specification.
- `docs/specifications/foreground-reconstruction.md` — symmetric foreground
  reconstruction specification.
- `docs/specifications/validation.md` — input validation and background
  mismatch validation specification.

---

## 17. Relationship to Other Specifications

**(Normative)**

- Background Analysis operates on `ImageData` as defined by the IO layer.
- Background Analysis uses the linear RGB color space defined by the Color
  Science layer.
- Background Analysis does not reuse border sampling logic from the Validation
  layer; it owns its own sampler.
- The estimated background color is intended to be passed into
  `reconstructPipeline()` as defined by the Pipeline specification.
- Background Analysis does not alter the Alpha Reconstruction, Foreground
  Reconstruction, Cleanup, or PNG Export specifications.

---

## 18. Usage Examples

**(Informative)**

### Example 1 — Load an image and read the estimated background

```ts
import { loadImage, analyzeBackground } from "alphaforge";

const image = await loadImage("./render-white.png");
const analysis = analyzeBackground(image);

console.log("Estimated background:", analysis.background);
```

### Example 2 — Check reliability before using the estimate

```ts
import { loadImage, analyzeBackground } from "alphaforge";

const image = await loadImage("./render-white.png");
const analysis = analyzeBackground(image);

if (analysis.isReliable) {
  console.log("Background is reliable:", analysis.background);
} else {
  console.warn("Background estimate is unreliable:", analysis.concerns);
}
```

### Example 3 — Typical automatic background inference workflow

```ts
import { loadImage, analyzeBackground, reconstructPipeline } from "alphaforge";

const imageA = await loadImage("./render-white.png");
const imageB = await loadImage("./render-black.png");

const analysisA = analyzeBackground(imageA);
const analysisB = analyzeBackground(imageB);

if (!analysisA.isReliable || !analysisB.isReliable) {
  // Caller decides what to do when inference is not reliable.
  throw new Error("Automatic background inference is not reliable enough.");
}

const result = await reconstructPipeline({
  observationAPath: "./render-white.png",
  observationBPath: "./render-black.png",
  backgroundA: analysisA.background,
  backgroundB: analysisB.background,
});
```

### Example 4 — Handling unreliable analyses

```ts
import { loadImage, analyzeBackground } from "alphaforge";

const image = await loadImage("./render-white.png");
const analysis = analyzeBackground(image);

if (!analysis.isReliable) {
  // Options for the caller:
  // 1. Prompt the user for manual background colors.
  // 2. Retry the capture with a cleaner, more uniform background.
  // 3. Skip automatic inference and use declared colors instead.
  console.log("Falling back to manually declared background colors.");
}
```

---

## 19. Recommended Workflow

**(Informative)**

The recommended workflow for automatic background inference is:

1. Load each observation with `loadImage()`.
2. Run `analyzeBackground()` on each observation independently.
3. Inspect `isReliable` for each result.
4. If both results are reliable, pass `analysis.background` into `reconstructPipeline()` as `backgroundA` and `backgroundB`.
5. If either result is unreliable, do not silently continue. Either request manual background colors, retry the capture, or skip automatic inference.

`analyzeBackground()` is deterministic and stateless. It only reports measurements; it never modifies the frozen reconstruction engine and never decides whether to proceed on behalf of the caller.
