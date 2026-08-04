/**
 * CLI error handling.
 *
 * The CLI distinguishes usage errors (exit code 2) from processing,
 * validation, reconstruction, and export errors (exit code 1). Library errors
 * are matched by their documented public `name` property (see API.md error
 * contract) so this module never needs to import internal `src/` modules.
 */

export class CliUsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CliUsageError";
  }
}

export class CliProcessingError extends Error {
  constructor(message: string, options: { readonly cause?: unknown } = {}) {
    super(message);
    this.name = "CliProcessingError";
    this.cause = options.cause;
  }

  readonly cause?: unknown;
}

export interface RenderedError {
  readonly message: string;
  readonly exitCode: number;
}

interface PublicErrorShape {
  name?: string;
  message?: string;
  cause?: unknown;
  issues?: ReadonlyArray<{ readonly message?: string }>;
  context?: { readonly path?: string };
}

function toErrorShape(error: unknown): PublicErrorShape {
  if (typeof error !== "object" || error === null) {
    return {};
  }
  return error as PublicErrorShape;
}

function getCause(error: unknown): unknown {
  return toErrorShape(error).cause;
}

function getErrorMessage(error: unknown): string {
  const message = toErrorShape(error).message;
  if (typeof message === "string" && message.length > 0) {
    return message;
  }
  return "An unknown error occurred.";
}

/**
 * Render an error into a user-facing message and exit code.
 *
 * Internal implementation details are never exposed. The library `cause` chain
 * is surfaced at most one level deep.
 */
export function renderError(error: unknown): RenderedError {
  if (error instanceof CliUsageError) {
    return { message: error.message, exitCode: 2 };
  }
  if (error instanceof CliProcessingError) {
    return { message: error.message, exitCode: 1 };
  }

  const name = toErrorShape(error).name ?? "";
  const message = getErrorMessage(error);

  switch (name) {
    case "ImageLoadError": {
      const path = toErrorShape(error).context?.path;
      const location = typeof path === "string" ? ` ("${path}")` : "";
      return { message: `Cannot read image${location}: ${message}`, exitCode: 1 };
    }
    case "ValidationError":
    case "MetadataValidationError":
    case "DimensionValidationError": {
      const issues = (toErrorShape(error).issues ?? []).filter(
        (issue) => typeof issue.message === "string",
      );
      const detail =
        issues.length > 0 ? ` Issues: ${issues.map((issue) => issue.message).join("; ")}` : "";
      return { message: `${message}${detail}`, exitCode: 1 };
    }
    case "BackgroundMismatchError":
      return { message: `Background mismatch: ${message}`, exitCode: 1 };
    case "PipelineError": {
      const causeMessage = getErrorMessage(getCause(error));
      const suffix = causeMessage.includes("unknown error") ? "" : ` Stage error: ${causeMessage}`;
      return { message: `Reconstruction failed: ${message}${suffix}`, exitCode: 1 };
    }
    case "CleanupError":
    case "TrimError":
    case "ExportError":
    case "AlphaReconstructionError":
    case "ForegroundReconstructionError":
      return { message, exitCode: 1 };
    default:
      return { message: `Unexpected error: ${message}`, exitCode: 1 };
  }
}
