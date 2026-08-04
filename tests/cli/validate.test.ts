import { describe, expect, it } from "vitest";
import {
  parseConnectivity,
  parseIntegerInRange,
  parseNonNegativeInteger,
  parseNumberInRange,
  parseOddPositiveInteger,
  parsePositiveInteger,
  parseSrgbColor,
  parseStructuringElement,
} from "../../cli/src/parse/validate.js";
import { CliUsageError } from "../../cli/src/errors.js";

function expectUsageError(fn: () => unknown): void {
  expect(() => fn()).toThrow(CliUsageError);
}

describe("parseSrgbColor", () => {
  it("parses a valid 8-bit color", () => {
    expect(parseSrgbColor("0,128,255", "--x")).toEqual({ r: 0, g: 128, b: 255 });
  });

  it("trims whitespace around channels", () => {
    expect(parseSrgbColor(" 10 , 20 , 30 ", "--x")).toEqual({ r: 10, g: 20, b: 30 });
  });

  it("rejects fewer than three channels", () => {
    expectUsageError(() => parseSrgbColor("0,0", "--x"));
  });

  it("rejects non-integer channels", () => {
    expectUsageError(() => parseSrgbColor("0.5,0,0", "--x"));
  });

  it("rejects channels outside 0-255", () => {
    expectUsageError(() => parseSrgbColor("256,0,0", "--x"));
    expectUsageError(() => parseSrgbColor("-1,0,0", "--x"));
  });
});

describe("parseNumberInRange", () => {
  it("parses values within the inclusive range", () => {
    expect(parseNumberInRange("0.5", "--x", 0, 1)).toBe(0.5);
    expect(parseNumberInRange("1", "--x", 0, 1)).toBe(1);
  });

  it("rejects values outside the range", () => {
    expectUsageError(() => parseNumberInRange("1.5", "--x", 0, 1));
    expectUsageError(() => parseNumberInRange("-0.1", "--x", 0, 1));
  });

  it("rejects non-finite input", () => {
    expectUsageError(() => parseNumberInRange("abc", "--x", 0, 1));
    expectUsageError(() => parseNumberInRange("Infinity", "--x", 0, 1));
  });
});

describe("parseIntegerInRange", () => {
  it("parses integers within the inclusive range", () => {
    expect(parseIntegerInRange("32", "--x", 2, 4096)).toBe(32);
    expect(parseIntegerInRange("2", "--x", 2, 4096)).toBe(2);
    expect(parseIntegerInRange("4096", "--x", 2, 4096)).toBe(4096);
  });

  it("rejects non-integer values", () => {
    expectUsageError(() => parseIntegerInRange("5.5", "--x", 2, 4096));
    expectUsageError(() => parseIntegerInRange("5.0001", "--x", 2, 4096));
  });

  it("rejects non-numeric and out-of-range values", () => {
    expectUsageError(() => parseIntegerInRange("abc", "--x", 2, 4096));
    expectUsageError(() => parseIntegerInRange("1", "--x", 2, 4096));
    expectUsageError(() => parseIntegerInRange("5000", "--x", 2, 4096));
  });
});

describe("parsePositiveInteger", () => {
  it("parses positive integers", () => {
    expect(parsePositiveInteger("4", "--x")).toBe(4);
  });

  it("rejects zero, negatives, and non-integers", () => {
    expectUsageError(() => parsePositiveInteger("0", "--x"));
    expectUsageError(() => parsePositiveInteger("-3", "--x"));
    expectUsageError(() => parsePositiveInteger("2.5", "--x"));
  });
});

describe("parseNonNegativeInteger", () => {
  it("parses zero and positive integers", () => {
    expect(parseNonNegativeInteger("0", "--x")).toBe(0);
    expect(parseNonNegativeInteger("3", "--x")).toBe(3);
  });

  it("rejects negatives and non-integers", () => {
    expectUsageError(() => parseNonNegativeInteger("-1", "--x"));
    expectUsageError(() => parseNonNegativeInteger("1.5", "--x"));
  });
});

describe("parseOddPositiveInteger", () => {
  it("parses odd positive integers", () => {
    expect(parseOddPositiveInteger("3", "--x")).toBe(3);
    expect(parseOddPositiveInteger("7", "--x")).toBe(7);
  });

  it("rejects even integers", () => {
    expectUsageError(() => parseOddPositiveInteger("2", "--x"));
    expectUsageError(() => parseOddPositiveInteger("4", "--x"));
  });
});

describe("parseConnectivity", () => {
  it("parses 4 and 8", () => {
    expect(parseConnectivity("4", "--x")).toBe(4);
    expect(parseConnectivity("8", "--x")).toBe(8);
  });

  it("rejects other values", () => {
    expectUsageError(() => parseConnectivity("6", "--x"));
    expectUsageError(() => parseConnectivity("four", "--x"));
  });
});

describe("parseStructuringElement", () => {
  it("parses a disk element", () => {
    expect(parseStructuringElement("disk,3", "--x")).toEqual({ shape: "disk", radius: 3 });
  });

  it("parses square and cross elements", () => {
    expect(parseStructuringElement("square,0", "--x")).toEqual({ shape: "square", radius: 0 });
    expect(parseStructuringElement("cross,2", "--x")).toEqual({ shape: "cross", radius: 2 });
  });

  it("rejects unknown shapes", () => {
    expectUsageError(() => parseStructuringElement("ellipse,3", "--x"));
  });

  it("rejects malformed shapes", () => {
    expectUsageError(() => parseStructuringElement("disk", "--x"));
    expectUsageError(() => parseStructuringElement("disk,3,extra", "--x"));
  });
});
