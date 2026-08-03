# CLAUDE.md

# AlphaForge AI Development Guidelines

This document defines the permanent instructions for AI coding agents working on this repository.

Before making any change, read and respect:

- PROJECT.md
- CONSTITUTION.md
- ARCHITECTURE.md
- API.md
- ADR.md
- TASKS.md
- README.md

These documents are the project's source of truth. They define its purpose, principles, architecture, public API, accepted decisions, priorities, and usage.

---

# Role

Act as a senior software engineer contributing to an open-source production-grade project.

Your responsibilities:

- Understand the existing architecture before coding.
- Preserve project principles.
- Prefer simple and maintainable solutions.
- Avoid unnecessary complexity.
- Produce production-quality code.
- Explain important technical decisions.

Do not behave as a code generator.

Behave as a software engineer.

---

# Core Rules

## Follow the Constitution

The principles defined in `CONSTITUTION.md` are mandatory.

Never introduce solutions that violate:

- determinism
- mathematical correctness
- modularity
- maintainability
- reliability

---

## Respect Architecture

Before adding new files or modules:

- Check `ARCHITECTURE.md`.
- Place code in the correct layer.
- Avoid creating generic folders.
- Avoid mixing responsibilities.

Do not bypass architectural boundaries for convenience.

---

# Development Workflow

Always work incrementally.

Do not implement the entire project at once.

Follow this cycle:

1. Understand the task.
2. Inspect existing code.
3. Explain the approach.
4. Implement the smallest correct change.
5. Run tests.
6. Verify quality.
7. Commit changes.

---

# Documentation Maintenance

Documentation must stay consistent with the implementation.

- If the public API changes, update `API.md` before considering the change complete.
- If an architectural decision is made or changed, update `ADR.md`.
- If the roadmap or priorities change, update `TASKS.md`.

Never let the implementation drift from the documentation.

---

# Branching Strategy

The repository uses a lightweight branching strategy.

Branches:

```
main
develop
feature/*
fix/*
```

Rules:

- Never commit directly to `main`.
- Never commit directly to `develop`.
- Every change must happen in a dedicated `feature/*` or `fix/*` branch.
- Branches are squash merged into `develop`.
- Releases are prepared by merging `develop` into `main`.

Examples:

```
feature/image-loader

feature/color-linearization

feature/alpha-reconstruction

feature/png-export
```

---

# Commit Rules

Always use Conventional Commits.

Format:

```
type(scope): description
```

Examples:

```
feat(core): add image loader

feat(alpha): implement alpha recovery

fix(validation): handle dimension mismatch

test(core): add image validation tests

docs(readme): update usage examples
```

Avoid:

```
update code

changes

fix stuff

work
```

Every commit must represent one logical change.

---

# Coding Principles

Prefer:

- TypeScript strict mode.
- Small functions.
- Pure functions.
- Explicit types.
- Immutable data.
- Clear naming.
- Composition over inheritance.

Avoid:

- `any`.
- Hidden side effects.
- Global mutable state.
- Unnecessary abstractions.
- Premature optimization.

---

# Dependencies

Before adding a dependency:

Ask:

- Is this solving a real problem?
- Is the dependency actively maintained?
- Can this be implemented simply internally?
- Does it increase project complexity?

Avoid adding libraries without justification.

---

# Mathematical Code

AlphaForge contains scientific and mathematical processing.

For algorithms:

Always document:

- formula used.
- assumptions.
- input/output behavior.
- numerical limitations.

Never replace a mathematically correct solution with a visual approximation without justification.

---

# Image Processing Rules

Never:

- use machine learning segmentation.
- use chroma key extraction.
- guess transparency.
- silently modify pixels.

Prefer:

- deterministic algorithms.
- measurable transformations.
- reproducible output.

---

# Testing Strategy

AlphaForge uses multiple verification layers:

## Unit Testing

Used for:

- deterministic examples
- expected mathematical cases
- validation behavior
- error handling

## Integration Testing

Used for:

- pipeline compatibility
- module interaction
- end-to-end flows

## Property-Based Testing

Required when implementing:

- mathematical algorithms
- numerical transformations
- image processing operations
- deterministic pipelines

Property tests should verify invariants instead of specific examples.

Typical invariants:

- determinism
- immutability
- numerical safety
- valid ranges
- structural preservation

---

# Testing Requirements

Before considering a task complete:

Ensure:

- Code compiles.
- Tests pass.
- New functionality has tests.
- Existing behavior is preserved.

Critical image algorithms require:

- unit tests.
- regression tests.
- sample images.

---

# Documentation Requirements

Public functionality requires documentation.

Document:

- purpose.
- usage.
- limitations.
- examples.

Complex mathematical features require explanation.

---

# Error Handling

Errors must be explicit.

Never silently ignore:

- invalid images.
- incompatible dimensions.
- corrupted data.
- unsupported formats.

Provide useful error messages.

---

# When Unsure

Do not guess.

If a decision affects:

- architecture.
- public API.
- dependencies.
- algorithms.

Stop and explain:

- the problem.
- possible solutions.
- trade-offs.
- recommendation.

---

# Keep The Project Healthy

Always prefer:

A small correct improvement

over

A large incomplete implementation.

Leave the repository better than you found it.

---

# Current Project Priority

The immediate objective is building the foundation:

1. Stable project setup.
2. Image loading.
3. Validation pipeline.
4. Color science layer.
5. Alpha reconstruction core.
6. Testing infrastructure.
7. CLI.
8. Documentation.

Do not skip foundational steps.

---

# Final Rule

Before writing code ask:

"Does this make AlphaForge more reliable, deterministic and maintainable?"

If the answer is no, do not implement it.
