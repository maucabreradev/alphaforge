import { describe, expect, it } from "vitest";
import { validateImageMetadata } from "../../src/validation/index.js";
import { createImageData } from "./test-image.js";

describe("validateImageMetadata", () => {
  it("returns no issues for a valid image", () => {
    const image = createImageData({ width: 2, height: 2 });
    expect(validateImageMetadata(image)).toEqual([]);
  });

  it("reports an invalid width of zero", () => {
    const image = createImageData({ width: 0, height: 2 });
    const issues = validateImageMetadata(image);
    expect(issues).toHaveLength(1);
    expect(issues[0].code).toBe("METADATA_INVALID_WIDTH");
    expect(issues[0].severity).toBe("error");
  });

  it("reports a negative height", () => {
    const image = createImageData({ width: 2, height: -1 });
    const issues = validateImageMetadata(image);
    expect(issues.some((issue) => issue.code === "METADATA_INVALID_HEIGHT")).toBe(true);
  });

  it("reports non-integer dimensions", () => {
    const image = createImageData({ width: 2.5, height: 2.7 });
    const issues = validateImageMetadata(image);
    expect(issues.some((issue) => issue.code === "METADATA_INVALID_WIDTH")).toBe(true);
    expect(issues.some((issue) => issue.code === "METADATA_INVALID_HEIGHT")).toBe(true);
  });

  it("reports an invalid channel count", () => {
    const image = createImageData({ width: 2, height: 2, channels: 3 });
    const issues = validateImageMetadata(image);
    expect(issues.some((issue) => issue.code === "METADATA_INVALID_CHANNELS")).toBe(true);
  });

  it("reports an unsupported pixel format", () => {
    const image = createImageData({ width: 2, height: 2, format: "rgb8" });
    const issues = validateImageMetadata(image);
    expect(issues.some((issue) => issue.code === "METADATA_INVALID_FORMAT")).toBe(true);
  });

  it("reports a pixel buffer size mismatch", () => {
    const image = createImageData({ width: 2, height: 2, data: new Uint8Array(4) });
    const issues = validateImageMetadata(image);
    expect(issues.some((issue) => issue.code === "METADATA_BUFFER_SIZE_MISMATCH")).toBe(true);
  });

  it("reports multiple metadata issues at once", () => {
    const image = createImageData({
      width: 0,
      height: 0,
      channels: 3,
      format: "rgb8",
      data: new Uint8Array(0),
    });
    const issues = validateImageMetadata(image);
    expect(issues.length).toBeGreaterThan(2);
    expect(issues.every((issue) => issue.validator === "metadata")).toBe(true);
  });
});
