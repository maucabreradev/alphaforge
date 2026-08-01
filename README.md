# AlphaForge

Deterministic post-processing for AI-generated production assets.

## About

AlphaForge transforms AI-generated images into production-ready digital assets using mathematically correct, deterministic algorithms. It does not generate images, and it does not rely on machine learning inference.

## Current Status

AlphaForge is in early development. The current focus is building a stable foundation: TypeScript toolchain, testing, linting, and project structure.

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

This repository follows Git Flow:

- `main` — production-ready state.
- `develop` — integration branch for features.
- `feature/*` — feature branches.

All changes must be made through feature branches.

### Contributing

Contributions should follow the principles defined in `CONSTITUTION.md`, the architecture in `ARCHITECTURE.md`, and the development guidelines in `CLAUDE.md`.

## License

[MIT](LICENSE)
