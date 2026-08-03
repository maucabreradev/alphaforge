/**
 * Error thrown when alpha reconstruction cannot be performed.
 *
 * This includes invalid inputs, incompatible observations, and numerically
 * unsafe background pairs.
 */
export class AlphaReconstructionError extends Error {
  constructor(
    message: string,
    options: {
      readonly cause?: unknown;
    } = {},
  ) {
    super(message);
    this.name = "AlphaReconstructionError";
    this.cause = options.cause;
  }

  readonly cause?: unknown;
}
