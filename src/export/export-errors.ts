/**
 * Error thrown when a PNG export cannot be completed.
 *
 * This includes invalid inputs, incompatible dimensions, unsupported formats,
 * and encoder failures.
 */
export class ExportError extends Error {
  constructor(
    message: string,
    options: {
      readonly cause?: unknown;
      readonly context?: { readonly path: string };
    } = {},
  ) {
    super(message);
    this.name = "ExportError";
    this.cause = options.cause;
    this.context = options.context;
  }

  readonly cause?: unknown;
  readonly context?: { readonly path: string };
}
