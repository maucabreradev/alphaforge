# Alpha Reconstruction Specification

## AlphaForge Reconstruction Pipeline — Part 1

**Version:** 0.1.0-draft

**Status:** Draft technical specification. This document defines normative
requirements for future implementations of AlphaForge alpha reconstruction.

**Branch:** `feature/algorithm-specification`

---

## 1. Abstract

This document specifies the alpha reconstruction stage of the AlphaForge
reconstruction pipeline. Alpha reconstruction recovers a per-pixel opacity value
from two aligned source images of the same foreground rendered against two
distinct, known background colors.

The algorithm is derived from the Porter-Duff "over" compositing operator. It
operates in linear RGB color space and does not use chroma-key extraction,
machine-learning segmentation, or RGB-distance heuristics.

---

## 2. Conformance

The key words "MUST", "MUST NOT", "REQUIRED", "SHALL", "SHALL NOT", "SHOULD",
"SHOULD NOT", "RECOMMENDED", "MAY", and "OPTIONAL" in this document are to be
interpreted as described in RFC 2119.

Sections explicitly marked **(Normative)** define mandatory behavior.

Sections explicitly marked **(Informative)** provide rationale, examples, future
direction, and non-binding guidance.

---

## 3. Scope

**(Normative)**

This specification applies to the AlphaForge alpha reconstruction stage only.

The alpha reconstruction stage MUST:

- Accept two aligned source images and two associated background color values.
- Produce a single scalar alpha channel representing the recovered opacity of
  the foreground.
- Operate in linear RGB color space.
- Be deterministic: identical inputs MUST produce identical outputs.

The alpha reconstruction stage MUST NOT:

- Use chroma-key extraction.
- Use machine-learning inference.
- Use RGB-distance or color-similarity heuristics as a replacement for the
  compositing equation.
- Invent or hallucinate information not present in the source images.

---

## 4. Mathematical Foundations

**(Normative)**

### 4.1 Color representation

All color values are represented as three-component vectors in linear RGB
space:

```
C = (C_r, C_g, C_b)
```

Each component is a real number in the range [0, 1].

The alpha value α is a scalar in the range [0, 1].

### 4.2 Physical compositing model

The source image is modeled as the result of the Porter-Duff "over" operator:

```
C = αF + (1 - α)B
```

where:

- `C` is the observed composite color.
- `F` is the foreground color.
- `B` is the known background color.
- `α` is the scalar opacity of the foreground.

This equation is applied per pixel. The compositing operation is linear and MUST
be performed on linear RGB values. Applying it to gamma-encoded sRGB values
produces mathematically incorrect results.

### 4.3 Two-observation model

AlphaForge receives two aligned observations of the same foreground:

```
C1 = αF + (1 - α)B1
C2 = αF + (1 - α)B2
```

where `B1` and `B2` are the two known background colors.

Subtracting the second equation from the first eliminates the unknown foreground
`F`:

```
C1 - C2 = (1 - α)(B1 - B2)
```

### 4.4 Per-channel alpha estimate

Rearranging the two-observation model yields an independent alpha estimate for
each color channel `c` ∈ {r, g, b}:

```
α_c = 1 - (C1_c - C2_c) / (B1_c - B2_c)
```

A mandatory minimum denominator `EPSILON` is REQUIRED to prevent division by zero
or by near-zero values that amplify quantization noise:

```
EPSILON = 1e-6
```

This estimate is valid only when the absolute denominator satisfies:

```
|B1_c - B2_c| > EPSILON
```

For each channel `c`, the alpha estimate `α_c` is defined as:

```
α_c = 1 - (C1_c - C2_c) / (B1_c - B2_c)
```

provided `|B1_c - B2_c| > EPSILON`.

### 4.5 Scalar alpha aggregation

Because alpha is a scalar property of the pixel, the three per-channel estimates
MUST be aggregated into a single deterministic scalar alpha value.

A deterministic aggregation strategy MUST be applied. The exact strategy
(e.g., mean, median, weighted average, or a robust estimator) is an implementation
detail that MUST be selected by the implementation and documented in its own
configuration or policy document.

The chosen strategy MUST satisfy the following invariants:

- It MUST be deterministic for identical inputs.
- It MUST produce a single scalar alpha value per pixel.
- It MUST produce a value in the range [0, 1] before any final clamping, unless
  numerical error requires clamping as defined in Section 6.

---

## 5. Assumptions

**(Normative)**

The following assumptions are preconditions for the alpha reconstruction stage.
An implementation MAY reject input that violates these assumptions.

### 5.1 Geometric alignment

The two source images MUST represent the same pixel geometry. The foreground
object MUST appear at the same pixel coordinates in both images.

### 5.2 Identical dimensions

The two source images MUST have identical width, height, and channel count.

### 5.3 Known background colors

The background colors `B1` and `B2` MUST be known and provided as input to the
algorithm. They MUST be substantially different. Substantially different means
that at least one color channel satisfies:

```
|B1_c - B2_c| > EPSILON
```

where `EPSILON` is the mandatory minimum denominator defined in Section 4.4.

### 5.4 Linear RGB input

The input observations `C1` and `C2` MUST be expressed in linear RGB color space
before the alpha reconstruction equation is applied. An implementation MUST
perform gamma decoding from any source color space (e.g., sRGB) before applying
the equations in this specification.

### 5.5 Foreground consistency

The foreground color `F` and opacity `α` MUST be identical between the two
observations, except for changes caused by the background color itself.

### 5.6 Background uniformity

Within each source image, the background color MUST be uniform. Local
variations in the background color are not modeled by this specification.

### 5.7 No secondary effects

The model does not account for reflections, refractions, translucent shadows, or
other background-dependent effects on the foreground appearance. An
implementation MUST document any such deviations from the physical model.

---

## 6. Numerical Stability

**(Normative)**

### 6.1 Division by zero

The mandatory minimum denominator `EPSILON` defined in Section 4.4 MUST be used
as the threshold for division safety.

If `|B1_c - B2_c| ≤ EPSILON` for a channel `c`, then the per-channel alpha
estimate for that channel MUST be excluded from the aggregation, or the
implementation MUST treat the channel as having no usable signal.

If all three channels have `|B1_c - B2_c| ≤ EPSILON`, the implementation MUST
report an error and MUST NOT produce a reconstructed alpha value.

### 6.2 Clamping

After aggregation and before output, the alpha value MUST be strictly clamped
to the physical range [0.0, 1.0]:

```
α_out = clamp(α_agg, 0.0, 1.0)
```

Any clamping operation MUST be documented in the implementation's numerical
stability policy.

### 6.3 Floating-point precision

All intermediate calculations SHOULD be performed using a floating-point
representation that preserves precision for the intended output bit depth. For
8-bit output, single-precision IEEE 754 floating-point arithmetic is sufficient.

### 6.4 Near-zero alpha

For pixels where `α_out` is exactly 0, the corresponding foreground color is not
defined by the alpha reconstruction equation. Foreground reconstruction is
covered by a separate specification.

---

## 7. Required Inputs

**(Normative)**

The alpha reconstruction stage MUST accept the following inputs:

1. **Observation 1** — an image `C1` in linear RGB color space.
2. **Observation 2** — an image `C2` in linear RGB color space.
3. **Background color 1** — a linear RGB color value `B1`.
4. **Background color 2** — a linear RGB color value `B2`.
5. **Aggregation policy** — a deterministic policy describing how per-channel
   alpha estimates are combined into a scalar alpha value.

The implementation MAY accept additional configuration parameters (e.g.,
output bit depth) provided that their behavior is documented. The value of
`EPSILON` is mandatory and MUST NOT be configurable.

---

## 8. Required Outputs

**(Normative)**

The alpha reconstruction stage MUST produce:

1. **Alpha channel** — a scalar value `α_out` for every pixel, in the range
   [0, 1].

The output format MAY be an image of the same width and height as the inputs,
containing one alpha channel per pixel. The channel layout and bit depth are
implementation-defined.

---

## 9. Deterministic Behavior

**(Normative)**

A conforming implementation MUST be deterministic:

- For any fixed set of inputs, the output alpha channel MUST be identical across
  runs on the same implementation.
- The aggregation policy MUST be deterministic.
- The order of operations MUST be deterministic.
- Floating-point operations MUST use the same precision and rounding mode on the
  same platform.

Portability across different hardware or floating-point units is an informative
goal but is not a normative requirement.

---

## 10. Error Handling

**(Normative)**

The alpha reconstruction stage MUST detect and report the following error
conditions:

1. **Dimension mismatch** — the two input images do not have identical width and
   height.
2. **Insufficient background difference** — `|B1_c - B2_c| ≤ EPSILON` for all channels.
3. **Invalid color space** — inputs are not provided in linear RGB and the
   implementation does not perform conversion.
4. **Out-of-range values** — input color values are outside the expected range
   and cannot be normalized.

Error messages SHOULD include sufficient context for the caller to identify the
cause. Errors MUST NOT be silently ignored.

---

## 11. Implementation Requirements

**(Normative)**

A conforming implementation MUST:

- Perform all compositing arithmetic in linear RGB.
- Apply the equations in Section 4 exactly as specified.
- Aggregate per-channel alpha estimates deterministically.
- Clamp the final alpha value to [0.0, 1.0].
- Document the aggregation policy and the value of `EPSILON`.

A conforming implementation MUST NOT:

- Use chroma-key extraction.
- Use machine-learning inference.
- Use RGB-distance heuristics as the primary reconstruction method.
- Modify the input images.

---

## 12. Relationship to Other Specifications

**(Normative)**

- The input observations `C1` and `C2` are produced by the color space conversion
  stage described in AlphaForge color science documentation.
- The output alpha channel is consumed by the foreground reconstruction stage
  described in `foreground-reconstruction.md`.
- The validation stage described in `validation.md` MUST run before alpha
  reconstruction.

---

## 13. Informative Discussion

**(Informative)**

### 13.1 Rationale

The two-observation approach removes the need to know the foreground color `F`
algebraically. By capturing the same foreground against two different known
backgrounds, the unknown foreground term cancels out when the observations are
subtracted. This is the only mathematically correct closed-form solution for `α`
given the stated assumptions.

### 13.2 Why linear RGB is mandatory

The Porter-Duff "over" operator is a linear interpolation. Gamma-encoded sRGB
values are not linear, so applying the compositing equation directly to them
would introduce systematic error. Converting to linear RGB preserves the physical
validity of the derivation.

### 13.3 Channel aggregation candidates

Candidate strategies for combining `α_r`, `α_g`, and `α_b` include:

- **Mean:** `(α_r + α_g + α_b) / 3`
- **Median:** `median(α_r, α_g, α_b)`
- **Weighted average:** weights based on channel magnitude or saturation.
- **Robust estimator:** a trimmed mean or L1 estimator that ignores outliers.

The default strategy will be selected in a future milestone after empirical
benchmarking. The normative requirement is only that the strategy be deterministic
and documented.

### 13.4 Background color neutrality

This specification intentionally does not require pure white or pure black. The
background colors are configuration parameters. The current production workflow
uses white `(255, 255, 255)` and dark `(10, 10, 10)` in sRGB, which correspond to
different linear RGB values after gamma decoding. Future implementations MAY use
other pairs as long as they are substantially different and known.

### 13.5 Benchmarking considerations

Future benchmarks SHOULD evaluate:

- Accuracy against synthetic ground-truth alpha mattes.
- Sensitivity to background color pairs.
- Sensitivity to channel aggregation strategies.
- Numerical stability near `α = 0` and `α = 1`.
- Performance per megapixel.

### 13.6 References

- Porter, T., & Duff, T. (1984). Compositing digital images. _ACM SIGGRAPH
  Computer Graphics_, 18(3), 253–259.
- Smith, A. R., & Blinn, J. F. (1996). Blue screen matting. _ACM SIGGRAPH
  Computer Graphics_, 30, 259–268.
- Wallace, B. A. (1981). Merging and transformation of raster images for cartoon
  animation. _ACM SIGGRAPH Computer Graphics_, 15(3), 253–262.

---

## 14. Change Log

**(Informative)**

- **0.1.0-draft** — Initial specification for Milestone 4.
- **0.1.1-draft** — Added mandatory `EPSILON` minimum denominator and clarified
  strict clamping to [0.0, 1.0] for the alpha output.
