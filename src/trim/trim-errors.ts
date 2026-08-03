/**
 * Error thrown when a transparent-border trim operation cannot be completed.
 */
export class TrimError extends Error {
  constructor(
    message: string,
    options: {
      readonly cause?: unknown;
      readonly context?: { readonly width: number; readonly height: number };
    } = {},
  ) {
    super(message);
    this.name = "TrimError";
    this.cause = options.cause;
    this.context = options.context;
  }

  readonly cause?: unknown;
  readonly context?: { readonly width: number; readonly height: number };
}
