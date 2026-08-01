# Cleanup Specification

## AlphaForge Reconstruction Pipeline — Part 3

**Version:** 0.1.0-draft

**Status:** Draft technical specification. This document defines normative
requirements for future implementations of AlphaForge cleanup.

**Branch:** `feature/algorithm-specification`

---

## 1. Abstract

This document specifies the cleanup stage of the AlphaForge reconstruction
pipeline. Cleanup is an optional deterministic refinement stage that operates on
the reconstructed alpha channel and, optionally, the reconstructed foreground
color image.

Cleanup MUST NOT invent information. It MUST preserve geometry and MUST be
deterministic.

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

This specification applies to the AlphaForge cleanup stage only.

The cleanup stage MAY:

- Refine the alpha channel.
- Remove isolated noise artifacts.
- Apply morphological and filtering operations.

The cleanup stage MUST NOT:

- Invent or hallucinate image information.
- Change the geometry of the foreground in a non-reversible manner.
- Use machine-learning inference.
- Use non-deterministic algorithms.

Cleanup is optional. An implementation MAY pass the reconstructed image through
cleanup unchanged if no cleanup policy is configured.

---

## 4. Assumptions

**(Normative)**

### 4.1 Input validity

The inputs to cleanup MUST be a valid reconstructed alpha channel and, optionally,
a valid reconstructed foreground image. The dimensions of all inputs MUST match.

### 4.2 Linear RGB

If cleanup operates on the foreground color image, it MUST operate on linear RGB
values. Operations that are not linear-RGB-aware MUST be documented as such.

### 4.3 Deterministic configuration

Every cleanup operation MUST be controlled by explicit configuration parameters.
The default values of these parameters are implementation-defined.

---

## 5. Mandatory Cleanup Behavior

**(Normative)**

### 5.1 Determinism

Every cleanup operation MUST be deterministic. Given identical inputs and
identical configuration, the output MUST be identical.

### 5.2 Information preservation

Cleanup MUST NOT invent information. Operations MUST only modify pixels based on
values present in the input alpha channel and, optionally, the input foreground
image.

### 5.3 Geometry preservation

Cleanup MUST preserve the overall geometry of the foreground. A cleanup
operation MAY remove small disconnected artifacts, but it MUST NOT merge or
sever connected structures that are larger than the configured artifact size.

### 5.4 Alpha channel bounds

After cleanup, every alpha value MUST remain in the range [0, 1].

### 5.5 Color channel bounds

If cleanup operates on the foreground color image, every color channel MUST
remain in the range [0, 1] after clamping.

---

## 6. Optional Cleanup Operations

**(Normative)**

The following operations are OPTIONAL. An implementation MAY support any subset
of them. If supported, each operation MUST be configurable and deterministic.

### 6.1 Alpha thresholding

Alpha thresholding converts near-transparent pixels to fully transparent and,
optionally, near-opaque pixels to fully opaque.

A thresholding operation MUST be parameterized by at least:

- A lower threshold `α_low`.
- An upper threshold `α_high`.

The operation MUST satisfy:

```
if α < α_low then α_out = 0
if α > α_high then α_out = 1
otherwise α_out = α
```

Values of `α_low` and `α_high` MUST be documented by the implementation.

### 6.2 Noise removal

Noise removal eliminates isolated pixel artifacts in the alpha channel.

A noise removal operation MUST be parameterized by a maximum artifact size in
pixels. Connected components smaller than this size MAY be removed.

The connectivity model (e.g., 4-connectivity or 8-connectivity) MUST be
documented.

### 6.3 Morphological opening

Morphological opening removes small protrusions from the foreground shape.

A morphological opening operation MUST be parameterized by a structuring element.
The shape and size of the structuring element MUST be documented.

### 6.4 Morphological closing

Morphological closing fills small holes in the foreground shape.

A morphological closing operation MUST be parameterized by a structuring element.
The shape and size of the structuring element MUST be documented.

### 6.5 Median filtering

Median filtering reduces high-frequency noise in the alpha channel and, optionally,
in the foreground color image.

A median filtering operation MUST be parameterized by a window size. The window size
MUST be a positive odd integer. The handling of edge pixels MUST be documented.

---

## 7. Configurable Cleanup Pipeline

**(Normative)**

A cleanup pipeline is an ordered sequence of cleanup operations. Each operation
receives the output of the previous operation as its input.

A pipeline configuration MUST specify:

1. The ordered list of operations.
2. The parameters for each operation.
3. Whether the operation applies to the alpha channel, the foreground image, or
   both.

An implementation MUST execute the operations in the specified order. An
implementation MUST NOT silently reorder operations.

---

## 8. Required Inputs

**(Normative)**

The cleanup stage MUST accept the following inputs:

1. **Alpha channel** — a scalar value for every pixel, in the range [0, 1].
2. **Foreground image** — a linear RGB color image. This input is OPTIONAL.
3. **Cleanup configuration** — an ordered list of cleanup operations and their
   parameters.

---

## 9. Required Outputs

**(Normative)**

The cleanup stage MUST produce:

1. **Cleaned alpha channel** — a scalar value for every pixel, in the range [0, 1].
2. **Cleaned foreground image** — a linear RGB color image. This output is
   OPTIONAL and is only produced if a foreground image was provided.

---

## 10. Deterministic Behavior

**(Normative)**

A conforming implementation MUST be deterministic:

- For any fixed set of inputs and configuration, the output MUST be identical
  across runs on the same implementation.
- The order of operations MUST be deterministic.
- The connectivity model, structuring element, and edge handling rules MUST be
  documented.

---

## 11. Error Handling

**(Normative)**

The cleanup stage MUST detect and report the following error conditions:

1. **Dimension mismatch** — the alpha channel and the foreground image do not have
   identical dimensions.
2. **Invalid alpha values** — input alpha values outside the range [0, 1].
3. **Invalid configuration** — an operation is configured with contradictory or
   out-of-range parameters.

Error messages SHOULD include sufficient context for the caller. Errors MUST NOT
be silently ignored.

---

## 12. Implementation Requirements

**(Normative)**

A conforming implementation MUST:

- Execute cleanup operations deterministically.
- Preserve alpha and color values within [0, 1].
- Document all configurable parameters and their defaults.
- Respect the order of operations specified in the pipeline configuration.

A conforming implementation MUST NOT:

- Use machine-learning inference.
- Invent image information.
- Apply cleanup operations that are not explicitly configured.

---

## 13. Relationship to Other Specifications

**(Normative)**

- The input alpha channel and foreground image are produced by the alpha and
  foreground reconstruction stages described in `alpha-reconstruction.md` and
  `foreground-reconstruction.md`.
- The output of cleanup is consumed by the export stage.

---

## 14. Informative Discussion

**(Informative)**

### 14.1 Rationale

Cleanup is intentionally optional. The reconstruction stages already produce a
mathematically correct alpha channel and foreground color. Cleanup exists only to
remove artifacts introduced by quantization, sensor noise, or imperfect
background uniformity.

### 14.2 Thresholding defaults

Default threshold values for `α_low` and `α_high` will be established after
benchmarking. Common starting points are `α_low = 0.01` and `α_high = 0.99`, but
these are not normative.

### 14.3 Morphological operations

Morphological opening and closing are useful for removing small artifacts while
preserving large-scale geometry. The choice of structuring element (e.g., disk,
square, cross) affects the result. A disk-shaped element is often preferred for
natural shapes because it is rotationally invariant.

### 14.4 Median filtering

Median filtering is edge-preserving and is well suited to alpha channels because
it does not blur hard edges. Common window sizes are 3x3 and 5x5.

### 14.5 Connected-component cleanup

Connected-component analysis can remove isolated single-pixel noise or small
clusters. The artifact size threshold should be chosen based on the expected
resolution and content.

### 14.6 Future pipeline evolution

Future versions of this specification MAY define:

- A default cleanup pipeline.
- Pipeline presets for common content types.
- Performance benchmarks for cleanup operations.
- Additional deterministic filters such as bilateral filtering or guided
  filtering.

### 14.7 References

- Serra, J. (1982). _Image Analysis and Mathematical Morphology_. Academic Press.
- Soille, P. (2003). _Morphological Image Analysis: Principles and Applications_.
  Springer.
- Porter, T., & Duff, T. (1984). Compositing digital images. _ACM SIGGRAPH
  Computer Graphics_, 18(3), 253–259.

---

## 15. Change Log

**(Informative)**

- **0.1.0-draft** — Initial specification for Milestone 4.
