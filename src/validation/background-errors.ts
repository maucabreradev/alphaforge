import { ValidationError } from "./validation-errors.js";
import type { MeasuredBackgroundColor } from "./background-validation.js";

/**
 * Context attached to a background mismatch error.
 */
export interface BackgroundMismatchContext {
  /** Declared linear RGB background color for the first observation. */
  readonly backgroundA: readonly [number, number, number];

  /** Declared linear RGB background color for the second observation. */
  readonly backgroundB: readonly [number, number, number];

  /** Measured background color for the first observation. */
  readonly measuredA: MeasuredBackgroundColor;

  /** Measured background color for the second observation. */
  readonly measuredB: MeasuredBackgroundColor;

  /** Linear RGB distance between declared and measured color for A. */
  readonly distanceA: number;

  /** Linear RGB distance between declared and measured color for B. */
  readonly distanceB: number;

  /** Threshold used for the mismatch decision. */
  readonly threshold: number;

  /** Path of the first observation image. */
  readonly pathA: string;

  /** Path of the second observation image. */
  readonly pathB: string;
}

/**
 * Error thrown when declared background colors are inconsistent with the colors
 * measured from the image borders.
 *
 * This error is deterministic and contains the measured colors, declared
 * colors, and distances so callers can diagnose the mismatch without rerunning
 * the measurement.
 */
export class BackgroundMismatchError extends ValidationError {
  constructor(
    message: string,
    options: {
      readonly cause?: unknown;
      readonly context?: BackgroundMismatchContext;
    } = {},
  ) {
    super(message, options);
    this.name = "BackgroundMismatchError";
    this.context = options.context;
  }

  readonly context?: BackgroundMismatchContext;
}
