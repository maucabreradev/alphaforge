/**
 * Error thrown when the reconstruction pipeline fails.
 *
 * The original error from the underlying stage is preserved in `cause` so
 * callers can produce actionable diagnostics.
 */
export class PipelineError extends Error {
  constructor(
    message: string,
    options: {
      readonly cause?: unknown;
    } = {},
  ) {
    super(message);
    this.name = "PipelineError";
    this.cause = options.cause;
  }

  readonly cause?: unknown;
}
