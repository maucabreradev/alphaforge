# AlphaForge CLI

AlphaForge ships a deterministic command-line interface for the reconstruction
pipeline. The CLI is a thin consumer of the public `alphaforge` API: every
operation goes through the compiled `dist/index.js` entry point, so behavior is
identical to using the library directly.

## Installation

The CLI binary is exposed as `alphaforge` through the `bin` field of the
package. After `npm install alphaforge` (or `pnpm install` in this repository),
run:

```bash
alphaforge --version
```

## Commands

### `reconstruct`

Reconstruct alpha and foreground from two observations.

```bash
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png
```

With explicit backgrounds and cleanup:

```bash
alphaforge reconstruct \
  --input-a render-white.png \
  --input-b render-black.png \
  --output reconstructed.png \
  --background-a 255,255,255 \
  --background-b 0,0,0 \
  --threshold-low 0.05 --threshold-high 0.95 \
  --noise-removal 4 \
  --median-filter 3 \
  --trim
```

Required flags:

- `--input-a <path>` — first observation image (PNG, RGB or RGBA).
- `--input-b <path>` — second observation image (PNG, RGB or RGBA).
- `--output <path>` — destination PNG path for the reconstructed image.

Background flags:

- `--background <mode>` — `auto` (default) detects backgrounds from the image
  borders; `--background-a` and `--background-b` must not be used together with
  it.
- `--background-a <rgb>` and `--background-b <rgb>` — explicit sRGB colors in
  the form `r,g,b` (each channel 0-255). Both must be provided together.
- `--background-strategy <s>` — detection strategy: `border-mean` (default),
  `border-median`, or `histogram-peak`.
- `--validate-background` — compare declared backgrounds against the measured
  borders and fail on mismatch.
- `--background-border-width <n>` — border strip width in pixels for
  validation; requires `--validate-background`.
- `--background-threshold <t>` — maximum accepted background mismatch (0-1);
  requires `--validate-background`.
- `--fail-on-unreliable-background` — fail when auto-detection reports an
  unreliable estimate.

Cleanup flags (all optional, see `API.md` and `docs/specifications/cleanup.md`):

- `--threshold-low <a>` / `--threshold-high <b>` — alpha threshold stage. Both
  must be provided together and `--threshold-low` must be strictly less than
  `--threshold-high`.
- `--noise-removal <n>` — remove connected artifacts smaller than `n` pixels.
- `--noise-connectivity <c>` — `4` or `8`; requires `--noise-removal`.
- `--median-filter <n>` — median filter window size (odd positive integer).
- `--morphology-open <shape,radius>` / `--morphology-closing <shape,radius>` —
  morphological opening/closing; `shape` is `square`, `disk`, or `cross` and
  `radius` is a non-negative integer.
- `--decontaminate-background <rgb>` — background color for color
  decontamination.
- `--decontaminate-strength <t>` — decontamination strength (0-1); requires
  `--decontaminate-background`.
- `--decontaminate-distance <t>` — decontamination distance threshold (0-1);
  requires `--decontaminate-background`.

Output flags:

- `--trim` — trim fully transparent borders from the result.
- `--trim-threshold <t>` — alpha value below which pixels are trimmed (default
  `0.001`); requires `--trim`.

Diagnostics:

- `--verbose` — print a pipeline execution summary (backgrounds and confidence,
  enabled cleanup stages, trim status, output dimensions, and crop).
- `--quiet` — suppress the success message. Cannot be combined with `--verbose`.

### `analyze`

Estimate the background color of a single image border.

```bash
alphaforge analyze --input render-white.png
```

Options:

- `--strategy <s>` — `border-mean` (default), `border-median`, or
  `histogram-peak`.
- `--border-width <n>` — border strip width in pixels.
- `--histogram-bins <n>` — histogram bins per channel for `histogram-peak`
  (2-4096).
- `--verbose` — print the full analysis result.
- `--quiet` — print only the sRGB color values.

### `help`

Print the help text. `alphaforge help`, `alphaforge --help`, and
`alphaforge <command> --help` are equivalent to the appropriate usage text.

### `version`

Print the version. `alphaforge --version` and `alphaforge -v` are equivalent.

## Exit Codes

| Code | Meaning                                                        |
| ---- | -------------------------------------------------------------- |
| `0`  | Success.                                                       |
| `1`  | Processing error (invalid image, pipeline failure, I/O error). |
| `2`  | Usage error (unknown command, invalid or missing flags).       |

## Determinism

The CLI is deterministic: the same inputs and flags always produce the same
output file. Auto-detected backgrounds, cleanup stages, and trimming all follow
the deterministic library algorithms; no randomness or machine learning is
involved.

## Development

The CLI lives in `cli/` and is built with the rest of the package:

```bash
pnpm build
pnpm build:cli
pnpm test
```

The CLI never imports from `src/`; a boundary-guard test
(`tests/cli/cli-boundary.test.ts`) enforces that all library access goes
through the compiled `dist/index.js` entry point. Build the library before
running the CLI integration tests (`tests/cli/cli-integration.test.ts`), which
assert that `dist/index.js` and `cli/dist/cli.js` exist.
