# Benchmark Fixtures

This directory defines the AlphaForge synthetic benchmark fixture architecture.

## Purpose

Synthetic fixtures are deterministic, reproducible test inputs that evaluate
how well AlphaForge reconstructs alpha and foreground from two observations.
Each fixture has an exact mathematical ground truth because the fixture
generator controls both the foreground and the compositing.

Fixtures are organized into five categories, each targeting a known AlphaForge
weakness:

| Category                 | Directory       | Fixtures evaluate                            | Example content                                      |
| ------------------------ | --------------- | -------------------------------------------- | ---------------------------------------------------- |
| Alpha geometry           | `alpha/`        | Mathematical alpha reconstruction            | discs, rectangles, polygons                          |
| Soft transparency        | `transparency/` | Alpha precision on semi-transparent pixels   | gradients, feathered edges, glows                    |
| Fine edge details        | `edges/`        | Edge preservation through reconstruction     | hair-like strands, thin rings, irregular silhouettes |
| Background contamination | `backgrounds/`  | Halo reduction under non-neutral backgrounds | near-black and colored background pairs              |
| Difficult cases          | `difficult/`    | Refinement and cleanup layers under stress   | color spill, low opacity, noise, small details       |

## Structure

```
fixtures/
  README.md                # this document
  synthetic/               # committed fixture definitions (JSON), one per fixture
    alpha/
    transparency/
    edges/
    backgrounds/
    difficult/
  generators/
    definitions.mjs        # fixture definition schema validation
    shapes.mjs             # deterministic alpha-field builders
    composite.mjs          # linear RGB forward compositing (Porter-Duff "over")
    encode.mjs             # sRGB encoding and PNG writing (sharp)
    manifest.mjs           # fixture definitions -> benchmark manifest cases
    generate.mjs           # generation entry point
```

## Fixture definition schema

Every fixture is defined by a JSON file under `synthetic/<category>/`. The
schema is validated by `generators/definitions.mjs`; a definition that does not
validate is a defect, never silently ignored.

```json
{
  "id": "alpha/disc-001",
  "category": "alpha",
  "difficulty": "easy",
  "enabled": true,
  "description": "Fully opaque disc with feathered edge on white and black backgrounds.",
  "purpose": "alpha-geometry",
  "width": 256,
  "height": 256,
  "backgroundA": [1.0, 1.0, 1.0],
  "backgroundB": [0.0, 0.0, 0.0],
  "shape": {
    "type": "disc",
    "center": [128, 128],
    "innerRadius": 90,
    "outerRadius": 96,
    "opacity": 1.0
  },
  "foreground": {
    "type": "solid",
    "color": [0.31, 0.12, 0.53]
  }
}
```

Fields:

| Field           | Required | Description                                                            |
| --------------- | -------- | ---------------------------------------------------------------------- |
| `id`            | yes      | Unique kebab-case identifier.                                          |
| `category`      | yes      | One of `alpha`, `transparency`, `edges`, `backgrounds`, `difficult`.   |
| `difficulty`    | yes      | One of `easy`, `medium`, `hard`.                                       |
| `enabled`       | yes      | Whether the runner should execute this fixture.                        |
| `description`   | yes      | Human-readable description of the fixture content.                     |
| `purpose`       | yes      | The quality dimension this fixture evaluates (see below).              |
| `width`         | yes      | Positive integer canvas width.                                         |
| `height`        | yes      | Positive integer canvas height.                                        |
| `backgroundA`   | yes      | Linear RGB background color of observation A, channels in `[0, 1]`.    |
| `backgroundB`   | yes      | Linear RGB background color of observation B, channels in `[0, 1]`.    |
| `shape`         | yes      | Deterministic alpha-field specification (see `generators/shapes.mjs`). |
| `foreground`    | yes      | Deterministic foreground color specification.                          |
| `contamination` | no       | Optional deterministic observation contamination (see below).          |

### `purpose`

A short, stable label describing which quality dimension the fixture
exercises, so future maintainers understand why a fixture exists. Existing
values:

- `alpha-geometry` — exact alpha recovery on simple geometry.
- `alpha-precision` — alpha accuracy on soft transitions.
- `edge-preservation` — retention of thin and irregular edge structure.
- `halo-reduction` — behavior on contaminated or non-neutral backgrounds.
- `refinement-stress` — noise, low opacity, and tiny details that stress
  refinement and cleanup layers.

### `contamination`

Optional deterministic deviation of the observations from the clean
composite. The ground truth alpha and foreground always remain the clean
values; only the observations are altered. This models real-world halo and
spill defects. See `generators/composite.mjs` for the exact formulas.

## Generated outputs

Fixture assets are generated on demand and are gitignored:

- Observations: `benchmarks/reconstruction/synthetic/<id>-a.png` and
  `<id>-b.png`.
- Ground truth: `benchmarks/reconstruction/expected/<id>-alpha.png` and
  `<id>-foreground.png`.

`benchmarks/datasets/synthetic.json` is a **derived artifact**: it is
regenerated from the fixture definitions and must not be edited by hand.
Edit a fixture definition and run the generator instead.

## Generation

The generator consumes only the public AlphaForge API (`dist/index.js`),
`sharp`, and Node built-ins. Build the project first:

```bash
pnpm build
node benchmarks/fixtures/generators/generate.mjs
```

Deterministic generation guarantee: the same definitions and the same
generator version always produce the same assets within the same environment.
PNG byte identity is not guaranteed across `sharp` versions; the committed
source of truth is the definitions plus the generator code.

Use `--out <directory>` to write assets to a custom directory (used by tests)
without touching the committed manifest:

```bash
node benchmarks/fixtures/generators/generate.mjs --out /tmp/alphaforge-fixtures
```

## Determinism rules

- No randomness is used. The seeded-noise fixture derives its values from a
  deterministic integer hash of the pixel coordinates and a fixed seed.
- All generation happens in linear RGB; sRGB encoding occurs only at the PNG
  boundary via the public `linearToSrgb` conversion.
- Ground truth is the exact alpha and foreground used for compositing; 8-bit
  PNG encoding quantizes stored ground truth to 1/255 steps, which is the
  same precision limit real assets have.

## Relationship to the benchmark framework

- Fixture definitions and generators live inside `benchmarks/` so the
  framework remains self-contained (ADR-018, ADR-019).
- The dataset manifest (`benchmarks/datasets/synthetic.json`) is derived from
  the definitions.
- Fixture generation is independent of `validation/` workflows and `scripts/`.
- Metrics consume the generated ground truth through the manifest; they never
  import fixture definitions or generators.
