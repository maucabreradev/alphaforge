import { describe, expect, it } from "vitest";
import { BackgroundMismatchError } from "../../src/validation/background-errors.js";
import { ValidationError } from "../../src/validation/validation-errors.js";

describe("BackgroundMismatchError", () => {
  it("extends ValidationError", () => {
    const error = new BackgroundMismatchError("test");
    expect(error).toBeInstanceOf(ValidationError);
  });

  it("sets the error name", () => {
    const error = new BackgroundMismatchError("test");
    expect(error.name).toBe("BackgroundMismatchError");
  });

  it("preserves the message", () => {
    const error = new BackgroundMismatchError("declared mismatch");
    expect(error.message).toBe("declared mismatch");
  });

  it("stores the optional cause", () => {
    const cause = new Error("underlying issue");
    const error = new BackgroundMismatchError("test", { cause });
    expect(error.cause).toBe(cause);
  });

  it("stores the optional context", () => {
    const context = {
      backgroundA: [1, 1, 1] as const,
      backgroundB: [0, 0, 0] as const,
      measuredA: {
        mean: [1, 1, 1] as const,
        variance: [0, 0, 0] as const,
        sampleCount: 100,
        min: [1, 1, 1] as const,
        max: [1, 1, 1] as const,
      },
      measuredB: {
        mean: [0, 0, 0] as const,
        variance: [0, 0, 0] as const,
        sampleCount: 100,
        min: [0, 0, 0] as const,
        max: [0, 0, 0] as const,
      },
      distanceA: 0,
      distanceB: 0,
      threshold: 0.05,
      pathA: "/a.png",
      pathB: "/b.png",
    };

    const error = new BackgroundMismatchError("test", { context });
    expect(error.context).toEqual(context);
  });
});
