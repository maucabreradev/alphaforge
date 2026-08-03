/**
 * Error thrown when foreground reconstruction cannot be performed.
 *
 * This includes invalid inputs, incompatible dimensions, and numerically
 * unsafe values that would prevent the inverse Porter–Duff equation from
 * being evaluated deterministically.
 */
export class ForegroundReconstructionError extends Error {
  constructor(
    message: string,
    options: {
      readonly cause?: unknown;
    } = {},
  ) {
    super(message);
    this.name = "ForegroundReconstructionError";
    this.cause = options.cause;
  }

  readonly cause?: unknown;
}
