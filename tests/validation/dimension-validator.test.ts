import { describe, expect, it } from "vitest";
import { validateImageDimensions } from "../../src/validation/index.js";
import { createImageData } from "./test-image.js";

describe("validateImageDimensions", () => {
  it("returns no issues when dimensions match", () => {
    const a = createImageData({ width: 2, height: 2 });
    const b = createImageData({ width: 2, height: 2 });
    expect(validateImageDimensions(a, b)).toEqual([]);
  });

  it("reports a width mismatch", () => {
    const a = createImageData({ width: 2, height: 2 });
    const b = createImageData({ width: 3, height: 2 });
    const issues = validateImageDimensions(a, b);
    expect(issues).toHaveLength(1);
    expect(issues[0].code).toBe("DIMENSION_WIDTH_MISMATCH");
    expect(issues[0].severity).toBe("error");
  });

  it("reports a height mismatch", () => {
    const a = createImageData({ width: 2, height: 2 });
    const b = createImageData({ width: 2, height: 3 });
    const issues = validateImageDimensions(a, b);
    expect(issues).toHaveLength(1);
    expect(issues[0].code).toBe("DIMENSION_HEIGHT_MISMATCH");
  });

  it("reports both width and height mismatches", () => {
    const a = createImageData({ width: 2, height: 2 });
    const b = createImageData({ width: 3, height: 4 });
    const issues = validateImageDimensions(a, b);
    expect(issues).toHaveLength(2);
    expect(issues.some((issue) => issue.code === "DIMENSION_WIDTH_MISMATCH")).toBe(true);
    expect(issues.some((issue) => issue.code === "DIMENSION_HEIGHT_MISMATCH")).toBe(true);
  });
});
