/**
 * Error thrown when cleanup cannot be performed.
 *
 * This includes invalid inputs, incompatible dimensions, and invalid
 * cleanup configuration.
 */
export class CleanupError extends Error {
  constructor(
    message: string,
    options: {
      readonly cause?: unknown;
    } = {},
  ) {
    super(message);
    this.name = "CleanupError";
    this.cause = options.cause;
  }

  readonly cause?: unknown;
}
