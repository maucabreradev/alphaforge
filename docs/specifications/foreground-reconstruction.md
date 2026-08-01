# Foreground Reconstruction Specification

## AlphaForge Reconstruction Pipeline — Part 2

**Version:** 0.1.0-draft

**Status:** Draft technical specification. This document defines normative
requirements for future implementations of AlphaForge foreground reconstruction.

**Branch:** `feature/algorithm-specification`

---

## 1. Abstract

This document specifies the foreground reconstruction stage of the AlphaForge
reconstruction pipeline. Foreground reconstruction recovers the original
foreground color of each pixel from an observed composite image, a known
background color, and the recovered alpha value.

The algorithm is the inverse of the Porter-Duff "over" operator. It operates in
linear RGB color space and is deterministic.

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

This specification applies to the AlphaForge foreground reconstruction stage only.

The foreground reconstruction stage MUST:

- Accept one observed composite image, one known background color, and a scalar
  alpha channel.
- Produce a reconstructed foreground color for every pixel.
- Operate in linear RGB color space.
- Be deterministic.

The foreground reconstruction stage MUST NOT:

- Invent or hallucinate foreground information.
- Use chroma-key extraction.
- Use machine-learning inference.
- Modify the input alpha channel.

---

## 4. Mathematical Foundations

**(Normative)**

### 4.1 Color representation

All color values are represented as three-component vectors in linear RGB space:

```
C = (C_r, C_g, C_b)
```

Each component is a real number in the range [0, 1].

The alpha value α is a scalar in the range [0, 1].

### 4.2 Physical compositing model

The observed composite image is modeled by the Porter-Duff "over" operator:

```
C = αF + (1 - α)B
```

where:

- `C` is the observed composite color.
- `F` is the foreground color.
- `B` is the known background color.
- `α` is the scalar opacity of the foreground.

### 4.3 Foreground recovery equation

Given `C`, `B`, and `α`, the foreground color `F` is recovered by solving the
compositing equation for `F`:

```
F = (C - (1 - α)B) / α
```

This equation MUST be applied per channel `c` ∈ {r, g, b}:

```
F_c = (C_c - (1 - α)B_c) / α
```

### 4.4 Domain restriction

For pixels where `α < ALPHA_THRESHOLD`, the foreground recovery equation is
undefined or numerically unstable. An implementation MUST handle these pixels
explicitly as specified in Section 6.1.

For pixels where `α ≥ ALPHA_THRESHOLD`, the foreground color is uniquely
determined by the equation in Section 4.3.

---

## 5. Assumptions

**(Normative)**

### 5.1 Linear RGB input

The observed composite image `C` and the background color `B` MUST be in linear
RGB color space. The alpha channel `α` is a scalar and is assumed to be linear.

### 5.2 Consistent geometry

The alpha channel and the composite image MUST have identical width and height.
Each pixel coordinate `(x, y)` corresponds to the same spatial location across all
inputs.

### 5.3 Known background color

The background color `B` MUST be the same color that was used to produce the
observed composite image `C`.

### 5.4 Valid alpha range

The input alpha channel MUST contain values in the range [0, 1]. Values outside
this range MUST be treated as errors or clamped by a prior stage.

### 5.5 Observation pairing

For the AlphaForge production pipeline, the observed composite image is one of
the two source observations used for alpha reconstruction. The corresponding
background color is the same `B1` or `B2` that was supplied to the alpha
reconstruction stage.

---

## 6. Numerical Stability

**(Normative)**

### 6.1 Near-zero alpha

A mandatory `ALPHA_THRESHOLD` is REQUIRED to prevent division by a near-zero
alpha value that would amplify quantization noise:

```
ALPHA_THRESHOLD = 0.01
```

For pixels where `α < ALPHA_THRESHOLD`, the implementation MUST NOT apply the
division `F_c = (C_c - (1 - α)B_c) / α`. Instead, the recovered foreground color
MUST default to the neutral value:

```
F_out = (0.0, 0.0, 0.0)
```

For pixels where `α ≥ ALPHA_THRESHOLD`, the foreground recovery equation MUST be
applied.

The value of `ALPHA_THRESHOLD` is mandatory and MUST NOT be configurable.

### 6.2 Clamping

After foreground reconstruction, each color channel `F_c` MUST be strictly
clamped to the physical range [0.0, 1.0]:

```
F_c_out = clamp(F_c, 0.0, 1.0)
```

This clamping is required because numerical error and out-of-gamut intermediate
results can produce values outside the valid range.

### 6.3 Floating-point precision

All intermediate calculations SHOULD be performed using a floating-point
representation that preserves precision for the intended output bit depth. For
8-bit output, single-precision IEEE 754 floating-point arithmetic is sufficient.

---

## 7. Required Inputs

**(Normative)**

The foreground reconstruction stage MUST accept the following inputs:

1. **Observed composite image** — an image `C` in linear RGB color space.
2. **Background color** — a linear RGB color value `B` corresponding to the
   background used to generate `C`.
3. **Alpha channel** — a scalar value `α` for every pixel, in the range [0, 1].

The implementation MAY accept additional configuration parameters (e.g.,
output bit depth) provided that their behavior is documented. The value of
`ALPHA_THRESHOLD` and the fallback color are mandatory and MUST NOT be
configurable.

---

## 8. Required Outputs

**(Normative)**

The foreground reconstruction stage MUST produce:

1. **Reconstructed foreground image** — a linear RGB color value `F_out` for
   every pixel.
2. **Alpha channel** — the same scalar alpha value `α` for every pixel, either
   included in the output image or passed through to the next stage.

The output foreground color `F_out` MUST be strictly clamped to [0.0, 1.0] per
channel.

---

## 9. Deterministic Behavior

**(Normative)**

A conforming implementation MUST be deterministic:

- For any fixed set of inputs, the output foreground image MUST be identical
  across runs on the same implementation.
- The fallback color for near-zero alpha pixels MUST be deterministic.
- The order of operations MUST be deterministic.
- Floating-point operations MUST use the same precision and rounding mode on the
  same platform.

---

## 10. Error Handling

**(Normative)**

The foreground reconstruction stage MUST detect and report the following error
conditions:

1. **Dimension mismatch** — the alpha channel and the composite image do not have
   identical width and height.
2. **Invalid alpha values** — alpha values outside the range [0, 1].
3. **Invalid color space** — inputs are not in linear RGB and the implementation
   does not perform conversion.

Error messages SHOULD include sufficient context for the caller to identify the
cause. Errors MUST NOT be silently ignored.

---

## 11. Implementation Requirements

**(Normative)**

A conforming implementation MUST:

- Apply the foreground recovery equation in Section 4.3 exactly.
- Handle near-zero alpha pixels deterministically.
- Clamp the output foreground color to [0.0, 1.0] per channel.
- Operate in linear RGB color space.
- Document the fallback color and the value of `ALPHA_THRESHOLD`.

A conforming implementation MUST NOT:

- Use chroma-key extraction.
- Use machine-learning inference.
- Use RGB-distance heuristics.
- Modify the input alpha channel.

---

## 12. Relationship to Other Specifications

**(Normative)**

- The alpha channel is produced by the alpha reconstruction stage described in
  `alpha-reconstruction.md`.
- The output foreground image is consumed by the cleanup stage described in
  `cleanup.md` and by the export stage.
- The validation stage described in `validation.md` MUST run before foreground
  reconstruction.

---

## 13. Informative Discussion

**(Informative)**

### 13.1 Rationale

The foreground recovery equation is the algebraic inverse of the "over"
operator. Given a correct alpha value and a known background, it is the only
mathematically correct way to recover the original foreground color without
additional information.

### 13.2 Straight alpha vs. premultiplied alpha

Alpha channels can be represented in two common forms:

- **Straight alpha:** The color channels store the original foreground color `F`.
  The composite is `C = αF + (1 - α)B`.
- **Premultiplied alpha:** The color channels store `αF`. The composite is
  `C = αF + (1 - α)B`, but the stored color is already multiplied by alpha.

This specification recovers the straight foreground color `F`. The equations in
Section 4.3 are defined for straight alpha.

A future export stage MAY convert to premultiplied alpha for storage or pipeline
convenience. The decision to store straight or premultiplied alpha in the final
PNG export is outside the scope of this specification and will be made in a
future milestone. PNG files conventionally use straight alpha.

### 13.3 Near-zero alpha handling

When `α < ALPHA_THRESHOLD`, the foreground recovery equation is numerically
unstable. A deterministic fallback is required to avoid undefined behavior or
division by zero. This specification mandates black `(0.0, 0.0, 0.0)` as the
fallback color to ensure reproducible output and to avoid propagating background
color artifacts into transparent regions.

### 13.4 Color recovery in shadows and edges

Because the alpha reconstruction stage is based on a physical model, anti-aliased
edges, soft shadows, and partial transparency are preserved as linear RGB and
alpha values. The foreground recovery stage then recovers the correct color for
these pixels, subject to the numerical limits of the input bit depth.

### 13.5 Benchmarking considerations

Future benchmarks SHOULD evaluate:

- Color accuracy against synthetic ground-truth foregrounds.
- Behavior near `α = 0` and `α = 1`.
- Impact of the fallback color choice.
- Impact of the `ALPHA_THRESHOLD` value.
- Sensitivity to noise in the alpha channel.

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
- **0.1.1-draft** — Replaced implementation-defined `α_min` with mandatory
  `ALPHA_THRESHOLD = 0.01`, specified black fallback `(0.0, 0.0, 0.0)`, and
  clarified strict clamping to [0.0, 1.0] for the recovered foreground color.
