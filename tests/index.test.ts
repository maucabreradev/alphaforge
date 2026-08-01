import { describe, expect, it } from "vitest";
import { VERSION } from "../src/index.js";

describe("alphaforge", () => {
  it("exports a version constant", () => {
    expect(VERSION).toBe("0.1.0");
  });
});
