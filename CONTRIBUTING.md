# Contributing to AlphaForge

Thank you for your interest in contributing to AlphaForge.

## Getting Started

AlphaForge uses [pnpm](https://pnpm.io), Node.js 20+, and TypeScript.

```bash
pnpm install
pnpm run build
pnpm run test
```

## Development Workflow

1. Open an issue or discussion before proposing large changes.
2. Create a short-lived branch from `develop`:
   - `feature/<name>` for new work.
   - `fix/<name>` for bug fixes.
3. Make focused, logically separated commits following [Conventional Commits](https://www.conventionalcommits.org/).
4. Ensure all checks pass:
   ```bash
   pnpm run format:check
   pnpm run lint
   pnpm run typecheck
   pnpm run test
   pnpm run build
   ```
5. Open a pull request against `develop`.

## Contribution Standards

- Follow the principles in `CONSTITUTION.md`.
- Respect the architecture in `ARCHITECTURE.md`.
- Only change public APIs after discussion; the public API is defined in `API.md`.
- Document architectural decisions in `ADR.md`.
- Update `TASKS.md` when roadmap items are completed or changed.
- Keep the mathematical reconstruction engine unchanged unless fixing a demonstrable defect.

## Testing

- Add unit tests for new behavior.
- Add integration tests for pipeline changes.
- Add property-based tests for mathematical transformations.
- Every bug fix should include a regression test.

## Documentation

- Update relevant documentation for public API changes.
- Keep `README.md`, `API.md`, `ARCHITECTURE.md`, and `PROJECT.md` consistent with the implementation.

## Questions

Open an issue or start a discussion on GitHub.
