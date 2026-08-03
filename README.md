# AlphaForge

Deterministic post-processing for AI-generated production assets.

## About

AlphaForge transforms AI-generated images into production-ready digital assets using mathematically correct, deterministic algorithms. It does not generate images, and it does not rely on machine learning inference.

## Current Status

AlphaForge is entering the **Core Freeze** phase. The deterministic reconstruction pipeline is implemented and tested, and the current focus is aligning governance, architecture, and specifications with the implementation before declaring the Core API stable.

## Project Documentation

For a full overview of the project, architecture, public API, accepted decisions, and formal specifications, see `PROJECT.md`. It is the source of truth for the documentation map.

Key documents:

- `PROJECT.md` — vision, mission, scope, goals, and documentation map.
- `CONSTITUTION.md` — long-term project principles.
- `ARCHITECTURE.md` — system architecture and module responsibilities.
- `API.md` — canonical registry of the public API.
- `ADR.md` — architecture decision records.
- `TASKS.md` — roadmap and milestones.
- `CHANGELOG.md` — project history.
- `docs/specifications/` — normative technical specifications for the reconstruction pipeline.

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
