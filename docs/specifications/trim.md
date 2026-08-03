# Transparent Border Trimming Specification

## AlphaForge Reconstruction Pipeline — Optional Geometry Stage

**Version:** 1.0.0

**Status:** Stable. This document defines normative requirements for the
AlphaForge transparent-border trimming stage.

---

## 1. Abstract

This document specifies the optional transparent-border trimming stage of the
AlphaForge reconstruction pipeline. Trimming removes unused transparent margins
from a reconstructed alpha/foreground pair and returns the smallest rectangle
that still contains every visible pixel.

Trimming is a deterministic geometric transformation. It is the only stage in
the optional post-processing layer that is permitted to change image geometry.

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

This specification applies to the AlphaForge transparent-border trimming stage
only.

The trimming stage MUST:

- Accept a reconstructed alpha channel and a matching foreground image.
- Compute the smallest integer-pixel rectangle containing visible pixels.
- Crop the alpha channel and foreground image to that rectangle.
- Preserve the exact value of every visible pixel.
- Be deterministic.

The trimming stage MUST NOT:

- Modify the frozen reconstruction engine.
- Perform color conversion, alpha reconstruction, or foreground reconstruction.
- Use machine-learning inference.
- Invent or remove visible pixels.
- Be enabled by default.

Trimming is optional. An implementation MUST pass the input through unchanged
when the trimming option is not configured.

---

## 4. Assumptions

**(Normative)**

### 4.1 Input validity

The inputs to trimming MUST be a valid reconstructed alpha channel and a valid
reconstructed foreground image with identical dimensions.

### 4.2 Linear RGB

The foreground image MUST be in linear RGB color space.

### 4.3 Alpha channel

The alpha channel MUST contain scalar values in the range `[0, 1]`.

---

## 5. Mandatory Trimming Behavior

**(Normative)**

### 5.1 Determinism

Every trimming operation MUST be deterministic. Given identical inputs and
identical configuration, the output MUST be identical across runs.

### 5.2 Alpha threshold

A pixel is considered visible when its alpha value is strictly greater than
the configured `alphaThreshold`. A pixel with alpha less than or equal to the
threshold is treated as transparent.

The default value of `alphaThreshold` is `0.001`. An implementation MUST allow
callers to set `alphaThreshold` to `0` for mathematically exact behavior.

### 5.3 Bounding box

The trimming stage MUST compute the smallest axis-aligned rectangle that
contains every visible pixel. The rectangle is defined by:

- `x`: the minimum column index of a visible pixel.
- `y`: the minimum row index of a visible pixel.
- `width`: `maximum visible column - x + 1`.
- `height`: `maximum visible row - y + 1`.

All values MUST be non-negative integers.

### 5.4 Cropping

The trimmed alpha channel MUST contain exactly the alpha values inside the
bounding box, in the same row-major order as the original.

The trimmed foreground image MUST contain exactly the RGB values inside the
bounding box, in the same row-major order as the original.

### 5.5 No visible pixels

If the input contains no visible pixels, the trimming stage MUST throw a typed
error explaining that no visible pixels exist. It MUST NOT silently return a
1×1 transparent image or any other default output.

---

## 6. Required Inputs

**(Normative)**

The trimming stage MUST accept the following inputs:

1. **Alpha channel** — a scalar value for every pixel, in the range `[0, 1]`.
2. **Foreground image** — a linear RGB color image.
3. **Optional alpha threshold** — a value in the range `[0, 1]`. Defaults to
   `0.001`.

---

## 7. Required Outputs

**(Normative)**

The trimming stage MUST produce:

1. **Trimmed alpha channel** — a scalar value for every visible pixel, in the
   range `[0, 1]`.
2. **Trimmed foreground image** — a linear RGB color image for every visible
   pixel.
3. **Crop rectangle** — integer pixel coordinates of the bounding box in the
   original input space.

---

## 8. Pipeline Integration

**(Normative)**

When trimming is requested through the reconstruction pipeline, the pipeline
MUST apply it after the optional cleanup stage and before returning the result.

If the input contains no visible pixels, the pipeline MUST report the trimming
error as a pipeline failure.

---

## 9. Error Handling

**(Normative)**

The trimming stage MUST detect and report the following error conditions:

1. **Dimension mismatch** — the alpha channel and foreground image do not have
   identical dimensions.
2. **Invalid alpha values** — alpha values outside the range `[0, 1]` or
   non-finite values.
3. **Invalid foreground values** — foreground values outside the range `[0, 1]`
   or non-finite values.
4. **Invalid alpha threshold** — the threshold is outside the range `[0, 1]` or
   non-finite.
5. **No visible pixels** — the input contains no pixel whose alpha is strictly
   greater than the threshold.

Error messages SHOULD include sufficient context for the caller. Errors MUST NOT
be silently ignored.

---

## 10. Implementation Requirements

**(Normative)**

A conforming implementation MUST:

- Execute the bounding-box scan deterministically.
- Preserve all visible pixel values exactly.
- Return valid dimensions for the cropped outputs.
- Document the default alpha threshold.

A conforming implementation MUST NOT:

- Use machine-learning inference.
- Invent image information.
- Remove visible pixels.
- Be enabled by default.

---

## 11. Relationship to Other Specifications

**(Normative)**

- The input alpha channel is produced by the alpha reconstruction stage
  described in `alpha-reconstruction.md` or by the cleanup stage described in
  `cleanup.md`.
- The input foreground image is produced by the foreground reconstruction stage
  described in `foreground-reconstruction.md` or by the cleanup stage described
  in `cleanup.md`.
- The output of trimming is consumed by the PNG export stage described in
  `png-export.md`.

---

## 12. Informative Discussion

**(Informative)**

### 12.1 Rationale

Transparent-border trimming is a convenience feature for production pipelines
that need tight bounding boxes. The reconstruction engine itself does not crop
its output because the mathematical model assumes a fixed canvas. Cropping is
an optional post-processing step that sits outside the frozen core.

### 12.2 Why a pure alpha scan is preferred

A scan over the alpha channel is simple, deterministic, and preserves the
exact linear RGB and alpha values. It avoids dependency on encoder behavior and
does not require color space conversion.

### 12.3 Default threshold

The default threshold of `0.001` removes margins that are effectively
transparent while preserving anti-aliased edges that are mathematically visible.
Callers may request exact behavior with `alphaThreshold: 0`.

### 12.4 Fully transparent inputs

Returning an error for fully transparent inputs keeps the behavior explicit.
Callers can decide whether to handle the error, inspect the original output, or
report the condition to the user.

### 12.5 References

- PNG Specification, Third Edition, W3C Recommendation.
- IEC 61966-2-1:1999 — sRGB standard.
