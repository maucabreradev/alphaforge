# AlphaForge

Deterministic post-processing for AI-generated production assets.

## About

AlphaForge transforms AI-generated images into production-ready digital assets using mathematically correct, deterministic algorithms. It does not generate images, and it does not rely on machine learning inference.

## Current Status

AlphaForge is in early development. The current focus is building a stable foundation: TypeScript toolchain, testing, linting, and project structure.

## Project Documentation

For a full overview of the project, architecture, public API, and accepted decisions, see:

- `PROJECT.md` — vision, mission, scope, and goals.
- `ARCHITECTURE.md` — architecture and module responsibilities.
- `API.md` — canonical registry of the public API.
- `ADR.md` — architecture decision records.

For the formal technical specifications of the reconstruction pipeline, see the documents in `docs/specifications/`:

- `alpha-reconstruction.md` — normative alpha reconstruction specification.
- `foreground-reconstruction.md` — normative foreground color recovery specification.
- `cleanup.md` — normative cleanup and post-processing specification.
- `validation.md` — normative input validation specification.
- `png-export.md` — normative PNG export specification.

## Development

This project uses [pnpm](https://pnpm.io), Node.js 20+, and TypeScript.

### Setup

```bash
pnpm install
```

### Available Scripts

| Script                  | Description                   |
| ----------------------- | ----------------------------- |
| `pnpm run build`        | Compile TypeScript to `dist/` |
| `pnpm run typecheck`    | Run TypeScript type checking  |
| `pnpm run test`         | Run tests                     |
| `pnpm run lint`         | Run ESLint                    |
| `pnpm run format:check` | Check Prettier formatting     |

### Workflow

This repository uses the following branching strategy:

- `main` — production-ready state.
- `develop` — integration branch for features.
- `feature/*` and `fix/*` — short-lived work branches.

Branches are squash merged into `develop`. Releases are prepared by merging `develop` into `main`.

### Contributing

Contributions should follow the principles defined in `CONSTITUTION.md`, the architecture in `ARCHITECTURE.md`, the public API contract in `API.md`, the accepted decisions in `ADR.md`, and the development guidelines in `CLAUDE.md`.

### Testing Philosophy

AlphaForge combines unit testing, integration testing, and property-based testing to verify deterministic behavior and mathematical correctness.

## License

[MIT](LICENSE)
