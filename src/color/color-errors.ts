/**
 * Error thrown when a color conversion cannot be performed.
 *
 * This error is internal to the color module and is not part of the public API.
 */
export class ColorConversionError extends Error {
  constructor(
    message: string,
    options: {
      readonly cause?: unknown;
    } = {},
  ) {
    super(message);
    this.name = "ColorConversionError";
    this.cause = options.cause;
  }

  readonly cause?: unknown;
}
