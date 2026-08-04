import { describe, expect, it } from "vitest";
import { CliProcessingError, CliUsageError, renderError } from "../../cli/src/errors.js";

function publicError(overrides: {
  name: string;
  message?: string;
  cause?: unknown;
  issues?: ReadonlyArray<{ readonly message?: string }>;
  context?: { readonly path?: string };
}): Error {
  const error = new Error(overrides.message ?? "Something failed.");
  error.name = overrides.name;
  if (overrides.cause !== undefined) {
    (error as { cause?: unknown }).cause = overrides.cause;
  }
  if (overrides.issues !== undefined) {
    (error as { issues?: unknown }).issues = overrides.issues;
  }
  if (overrides.context !== undefined) {
    (error as { context?: unknown }).context = overrides.context;
  }
  return error;
}

describe("renderError", () => {
  it("renders usage errors with exit code 2", () => {
    const rendered = renderError(new CliUsageError("Unknown command."));
    expect(rendered).toEqual({ message: "Unknown command.", exitCode: 2 });
  });

  it("renders CLI processing errors with exit code 1", () => {
    const rendered = renderError(
      new CliProcessingError("Auto-detected background is unreliable.", {
        cause: new Error("internal detail"),
      }),
    );
    expect(rendered).toEqual({
      message: "Auto-detected background is unreliable.",
      exitCode: 1,
    });
  });

  it("renders image load errors with the failing path", () => {
    const rendered = renderError(
      publicError({
        name: "ImageLoadError",
        message: "Failed to load image from /tmp/a.png",
        context: { path: "/tmp/a.png" },
      }),
    );
    expect(rendered).toEqual({
      message: 'Cannot read image ("/tmp/a.png"): Failed to load image from /tmp/a.png',
      exitCode: 1,
    });
  });

  it("renders validation errors with their issues", () => {
    const rendered = renderError(
      publicError({
        name: "ValidationError",
        message: "Images are invalid.",
        issues: [{ message: "Dimension mismatch: 4x4 vs 8x8" }],
      }),
    );
    expect(rendered).toEqual({
      message: "Images are invalid. Issues: Dimension mismatch: 4x4 vs 8x8",
      exitCode: 1,
    });
  });

  it("renders background mismatch errors", () => {
    const rendered = renderError(
      publicError({
        name: "BackgroundMismatchError",
        message: "Background distance 0.12 exceeds 0.1.",
      }),
    );
    expect(rendered).toEqual({
      message: "Background mismatch: Background distance 0.12 exceeds 0.1.",
      exitCode: 1,
    });
  });

  it("renders pipeline errors with one level of cause detail", () => {
    const rendered = renderError(
      publicError({
        name: "PipelineError",
        message: "Reconstruction pipeline failed.",
        cause: publicError({
          name: "ImageLoadError",
          message: "Failed to load image from /tmp/a.png",
        }),
      }),
    );
    expect(rendered).toEqual({
      message:
        "Reconstruction failed: Reconstruction pipeline failed. Stage error: Failed to load image from /tmp/a.png",
      exitCode: 1,
    });
  });

  it("omits the stage detail when the pipeline cause has no message", () => {
    const rendered = renderError(
      publicError({ name: "PipelineError", message: "Reconstruction pipeline failed.", cause: {} }),
    );
    expect(rendered).toEqual({
      message: "Reconstruction failed: Reconstruction pipeline failed.",
      exitCode: 1,
    });
  });

  it.each([
    "CleanupError",
    "TrimError",
    "ExportError",
    "AlphaReconstructionError",
    "ForegroundReconstructionError",
  ])("renders %s errors without exposing internals", (name) => {
    const rendered = renderError(publicError({ name, message: "Stage failed." }));
    expect(rendered).toEqual({ message: "Stage failed.", exitCode: 1 });
  });

  it("renders unknown errors as unexpected with exit code 1", () => {
    const rendered = renderError(new Error("Something odd."));
    expect(rendered.message).toContain("Unexpected error");
    expect(rendered.exitCode).toBe(1);
  });

  it("never renders non-error values with a stack trace", () => {
    const rendered = renderError("boom");
    expect(rendered.message).toContain("unknown error");
    expect(rendered.exitCode).toBe(1);
  });
});
