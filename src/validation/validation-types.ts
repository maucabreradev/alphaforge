export type Severity = "error" | "warning";

/**
 * A single validation issue discovered by a validator.
 */
export interface ValidationIssue {
  /** Machine-readable identifier for the issue. */
  readonly code: string;

  /** Human-readable description of the issue. */
  readonly message: string;

  /** Severity of the issue. */
  readonly severity: Severity;

  /** Name of the validator that produced this issue. */
  readonly validator: string;
}

/**
 * Structured result of validating a pair of images.
 */
export interface ValidationResult {
  /** True when no issues were found. */
  readonly isValid: boolean;

  /** All issues discovered during validation. */
  readonly issues: readonly ValidationIssue[];
}
