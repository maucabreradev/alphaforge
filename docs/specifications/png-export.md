# PNG Export Specification

## AlphaForge Reconstruction Pipeline — Part 4

**Version:** 0.1.0-draft

**Status:** Draft technical specification. This document defines normative
requirements for future implementations of AlphaForge PNG export.

**Branch:** `feature/png-export`

---

## 1. Abstract

This document specifies the PNG export stage of the AlphaForge reconstruction
pipeline. PNG export converts deterministic reconstructed data into a standard
RGBA8 PNG asset.

The export stage is purely a conversion and encoding boundary. It does not
perform mathematical reconstruction, color guessing, or hidden processing.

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

This specification applies to the AlphaForge PNG export stage only.

The PNG export stage MUST:

- Accept a reconstructed foreground image and a matching alpha channel.
- Convert the linear RGB foreground and linear alpha into an sRGB RGBA8 PNG
  file.
- Use the existing color conversion boundary for sRGB encoding.
- Be deterministic.

The PNG export stage MUST NOT:

- Perform alpha or foreground reconstruction.
- Perform cleanup or post-processing.
- Guess or invent pixel values.
- Use machine-learning inference.
- Modify the input data.

---

## 4. Input Requirements

**(Normative)**

### 4.1 ForegroundImageData

The foreground image input MUST:

- Contain exactly three channels.
- Represent linear RGB color values.
- Store values in a `Float32Array`.
- Contain values in the range `[0, 1]`.

### 4.2 AlphaChannelData

The alpha channel input MUST:

- Contain exactly one channel.
- Store values in a `Float32Array`.
- Contain values in the range `[0, 1]`.

### 4.3 Dimensions

The foreground image and the alpha channel MUST have identical width and height.

### 4.4 Output path

The export stage MUST be provided with a destination path. The path MUST be a
non-empty string.

---

## 5. Processing Pipeline

**(Normative)**

The PNG export stage MUST perform the following steps in order:

```
ForegroundImageData
+
AlphaChannelData

        ↓

Create temporary Linear RGBA representation

        ↓

linearToSrgb()

        ↓

RGBA8 ImageData

        ↓

PNG encoding

        ↓

Output file
```

The temporary Linear RGBA representation MUST contain the red, green, blue, and
alpha values for each pixel in RGBA order.

---

## 6. Color Requirements

**(Normative)**

### 6.1 Gamma conversion

RGB conversion to sRGB MUST use the existing `linearToSrgb` function from the
color module.

### 6.2 No duplicated color logic

The export stage MUST NOT duplicate gamma conversion logic or implement a
separate sRGB encoding path.

### 6.3 Alpha handling

Alpha values MUST remain unchanged during color conversion. The alpha channel
MUST be passed through to the RGBA8 output without additional transformation,
clamping, or quantization beyond what is required for 8-bit storage.

### 6.4 Output format

The output file MUST be a standard RGBA8 PNG with straight alpha.

---

## 7. Validation Requirements

**(Normative)**

The export stage MUST reject the following conditions:

1. **Missing path** — the output path is empty or not a string.
2. **Dimension mismatch** — the foreground image and the alpha channel do not have
   identical width and height.
3. **Invalid channel counts** — the foreground image does not have exactly three
   channels, or the alpha channel does not have exactly one channel.
4. **NaN values** — any foreground or alpha value is `NaN`.
5. **Infinity values** — any foreground or alpha value is positive or negative
   `Infinity`.
6. **RGB values outside `[0, 1]`** — any foreground color channel is outside the
   range `[0, 1]`.
7. **Alpha values outside `[0, 1]`** — any alpha value is outside the range
   `[0, 1]`.

The input data MUST NOT be mutated during validation or export.

---

## 8. Determinism Requirements

**(Normative)**

The PNG export stage MUST be deterministic:

- The export stage MUST NOT use randomness.
- The export stage MUST NOT use hidden processing or implicit defaults.
- The same logical input MUST produce equivalent processing results.
- The export stage MUST preserve reproducibility.

An absolute byte-level PNG hash across different Sharp or libvips versions is
NOT guaranteed. AlphaForge guarantees deterministic preprocessing and encoding
behavior within the supported encoder environment.

---

## 9. Error Handling

**(Normative)**

The PNG export stage MUST report failures through an `ExportError` class.

`ExportError` MUST:

- Extend `Error`.
- Set its `name` property to the class name.
- Support an optional `cause` property.
- Support an optional `context` property if additional caller information is
  available.

Errors MUST NOT be silently ignored.

---

## 10. Relationship to Other Specifications

**(Normative)**

- The input `ForegroundImageData` is produced by the foreground reconstruction
  stage described in `foreground-reconstruction.md`.
- The input `AlphaChannelData` is produced by the alpha reconstruction stage
  described in `alpha-reconstruction.md` or by the cleanup stage described in
  `cleanup.md`.
- The color conversion is performed by the color science stage described in the
  AlphaForge color science documentation.

---

## 11. Informative Discussion

**(Informative)**

### 11.1 Rationale

PNG export is the final deterministic boundary between AlphaForge's internal
linear RGB representations and standard production assets. Keeping the export
stage small and focused on conversion and encoding ensures that it cannot
accidentally introduce mathematical errors or non-deterministic adjustments.

### 11.2 Why reuse `linearToSrgb`

Reusing the existing color conversion function guarantees that every output PNG
shares the same gamma encoding as the rest of the library. Duplicating the
code would create a risk of inconsistent behavior and additional maintenance.

### 11.3 Straight alpha

PNG files conventionally store straight alpha. The reconstructed foreground
already contains the original color channels, and the alpha channel is stored
independently. This matches the expected output format for production pipelines.

### 11.4 Encoder determinism

Sharp delegates encoding to libvips. While the preprocessing steps performed by
AlphaForge are deterministic, the exact bytes produced by a PNG encoder may
vary across versions. The project therefore guarantees reproducible processing
behavior rather than a specific binary signature.

### 11.5 References

- PNG Specification, Third Edition, W3C Recommendation.
- IEC 61966-2-1:1999 — sRGB standard.
- Porter, T., & Duff, T. (1984). Compositing digital images. _ACM SIGGRAPH
  Computer Graphics_, 18(3), 253–259.

---

## 12. Change Log

**(Informative)**

- **0.1.0-draft** — Initial specification for Milestone 8.
