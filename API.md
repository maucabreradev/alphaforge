# API.md

# AlphaForge Public API

This document is the canonical registry of the AlphaForge public API.

The public API boundary is the package root entry point (`src/index.ts` / `dist/index.js`). Any export that is not re-exported from the package root is considered **Internal** and may change without notice.

Only APIs documented in this file are **Public**. Public APIs are covered by the stability contract; Internal APIs are not.

## Status Legend

| Status     | Meaning                                                               |
| ---------- | --------------------------------------------------------------------- |
| Public     | Part of the supported public API. Changes follow semantic versioning. |
| Internal   | Not part of the public API. May change or be removed without notice.  |
| Deprecated | Public API that is planned for removal.                               |

## Public API

### IO

| Name               | Status | Source file              | Re-export location                 | Description                                                             |
| ------------------ | ------ | ------------------------ | ---------------------------------- | ----------------------------------------------------------------------- |
| `VERSION`          | Public | `src/index.ts`           | `src/index.ts`                     | Library version string.                                                 |
| `loadImage`        | Public | `src/io/image-loader.ts` | `src/io/index.ts` → `src/index.ts` | Load and decode an image file into the AlphaForge RGBA8 representation. |
| `ImageData`        | Public | `src/io/image-types.ts`  | `src/io/index.ts` → `src/index.ts` | Immutable decoded RGBA8 image container.                                |
| `LoadImageOptions` | Public | `src/io/image-types.ts`  | `src/io/index.ts` → `src/index.ts` | Options for `loadImage`.                                                |
| `ImageLoadError`   | Public | `src/io/image-types.ts`  | `src/io/index.ts` → `src/index.ts` | Error thrown when image loading or decoding fails.                      |

### Validation

| Name                       | Status | Source file                             | Re-export location                         | Description                                                              |
| -------------------------- | ------ | --------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------ |
| `validateImages`           | Public | `src/validation/validate-images.ts`     | `src/validation/index.ts` → `src/index.ts` | Validate a pair of images for metadata and dimension compatibility.      |
| `assertImagesValid`        | Public | `src/validation/validate-images.ts`     | `src/validation/index.ts` → `src/index.ts` | Assert that a pair of images is valid, throwing typed errors on failure. |
| `validateImageMetadata`    | Public | `src/validation/metadata-validator.ts`  | `src/validation/index.ts` → `src/index.ts` | Validate the metadata of a single image.                                 |
| `validateImageDimensions`  | Public | `src/validation/dimension-validator.ts` | `src/validation/index.ts` → `src/index.ts` | Validate that two images have matching dimensions.                       |
| `ValidationError`          | Public | `src/validation/validation-errors.ts`   | `src/validation/index.ts` → `src/index.ts` | Base error for all validation failures.                                  |
| `MetadataValidationError`  | Public | `src/validation/validation-errors.ts`   | `src/validation/index.ts` → `src/index.ts` | Error thrown when image metadata is invalid.                             |
| `DimensionValidationError` | Public | `src/validation/validation-errors.ts`   | `src/validation/index.ts` → `src/index.ts` | Error thrown when image dimensions are incompatible.                     |
| `ValidationIssue`          | Public | `src/validation/validation-types.ts`    | `src/validation/index.ts` → `src/index.ts` | A single validation issue discovered by a validator.                     |
| `ValidationResult`         | Public | `src/validation/validation-types.ts`    | `src/validation/index.ts` → `src/index.ts` | Structured result of validating an image pair.                           |

### Color

| Name              | Status | Source file                    | Re-export location                    | Description                                                |
| ----------------- | ------ | ------------------------------ | ------------------------------------- | ---------------------------------------------------------- |
| `srgbToLinear`    | Public | `src/color/color-converter.ts` | `src/color/index.ts` → `src/index.ts` | Convert an RGBA8 image to linear RGB color space.          |
| `linearToSrgb`    | Public | `src/color/color-converter.ts` | `src/color/index.ts` → `src/index.ts` | Convert a linear RGB image back to RGBA8 sRGB color space. |
| `LinearImageData` | Public | `src/color/color-types.ts`     | `src/color/index.ts` → `src/index.ts` | Immutable decoded image data in linear RGB color space.    |

Anything not listed above is Internal. Internal helpers such as `PixelFormat`, `Severity`, `srgbToLinearChannel`, and `linearToSrgbChannel` are intentionally omitted because they are not re-exported from the package root.
