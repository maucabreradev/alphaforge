import { describe, expect, it } from "vitest";
import { parseCli } from "../../cli/src/parse/args.js";
import { CliUsageError } from "../../cli/src/errors.js";

describe("parseCli dispatch", () => {
  it("returns help when no arguments are given", () => {
    expect(parseCli([])).toEqual({ command: "help" });
  });

  it("dispatches help flags", () => {
    expect(parseCli(["--help"])).toEqual({ command: "help" });
    expect(parseCli(["-h"])).toEqual({ command: "help" });
  });

  it("dispatches the bare help command", () => {
    expect(parseCli(["help"])).toEqual({ command: "help" });
  });

  it("dispatches help with a command topic", () => {
    expect(parseCli(["help", "reconstruct"])).toEqual({ command: "help", topic: "reconstruct" });
    expect(parseCli(["help", "analyze"])).toEqual({ command: "help", topic: "analyze" });
  });

  it("ignores unknown topics after the help command", () => {
    expect(parseCli(["help", "frobnicate"])).toEqual({ command: "help" });
  });

  it("dispatches version flags", () => {
    expect(parseCli(["--version"])).toEqual({ command: "version" });
    expect(parseCli(["-v"])).toEqual({ command: "version" });
  });

  it("dispatches the bare version command", () => {
    expect(parseCli(["version"])).toEqual({ command: "version" });
  });

  it("returns command-specific help when a subcommand asks for help", () => {
    expect(parseCli(["reconstruct", "--help"])).toEqual({ command: "help", topic: "reconstruct" });
    expect(parseCli(["analyze", "-h"])).toEqual({ command: "help", topic: "analyze" });
  });

  it("returns general help when a help flag follows a non-command", () => {
    expect(parseCli(["version", "--help"])).toEqual({ command: "help" });
    expect(parseCli(["help", "--help"])).toEqual({ command: "help" });
  });

  it("throws a usage error for unknown commands", () => {
    expect(() => parseCli(["frobnicate"])).toThrow(CliUsageError);
  });
});

describe("parseCli reconstruct validation", () => {
  it("requires all positional inputs and the output", () => {
    expect(() => parseCli(["reconstruct"])).toThrow(CliUsageError);
    expect(() => parseCli(["reconstruct", "--input-a", "a.png"])).toThrow(CliUsageError);
    expect(() => parseCli(["reconstruct", "--input-a", "a.png", "--input-b", "b.png"])).toThrow(
      CliUsageError,
    );
  });

  it("parses a minimal valid invocation", () => {
    const parsed = parseCli([
      "reconstruct",
      "--input-a",
      "a.png",
      "--input-b",
      "b.png",
      "--output",
      "o.png",
    ]);
    expect(parsed.command).toBe("reconstruct");
    if (parsed.command !== "reconstruct") return;
    expect(parsed.values.inputA).toBe("a.png");
    expect(parsed.values.inputB).toBe("b.png");
    expect(parsed.values.output).toBe("o.png");
    expect(parsed.values.backgroundMode).toBe("auto");
    expect(parsed.values.strategy).toBe("border-mean");
    expect(parsed.values.trim).toBe(false);
    expect(parsed.values.verbose).toBe(false);
    expect(parsed.values.quiet).toBe(false);
  });

  it("requires background-a and background-b together", () => {
    expect(() =>
      parseCli([
        "reconstruct",
        "--input-a",
        "a.png",
        "--input-b",
        "b.png",
        "--output",
        "o.png",
        "--background-a",
        "0,0,0",
      ]),
    ).toThrow(/--background-b/);
    expect(() =>
      parseCli([
        "reconstruct",
        "--input-a",
        "a.png",
        "--input-b",
        "b.png",
        "--output",
        "o.png",
        "--background-b",
        "255,255,255",
      ]),
    ).toThrow(/--background-a/);
  });

  it("rejects --background combined with explicit background colors", () => {
    expect(() =>
      parseCli([
        "reconstruct",
        "--input-a",
        "a.png",
        "--input-b",
        "b.png",
        "--output",
        "o.png",
        "--background",
        "auto",
        "--background-a",
        "0,0,0",
        "--background-b",
        "255,255,255",
      ]),
    ).toThrow(/cannot be combined with --background-a or --background-b/);
  });

  it("accepts an explicit --background auto", () => {
    const parsed = parseCli([
      "reconstruct",
      "--input-a",
      "a.png",
      "--input-b",
      "b.png",
      "--output",
      "o.png",
      "--background",
      "auto",
    ]);
    if (parsed.command !== "reconstruct") return;
    expect(parsed.values.backgroundMode).toBe("auto");
  });

  it("requires --validate-background for background validation flags", () => {
    expect(() =>
      parseCli([
        "reconstruct",
        "--input-a",
        "a.png",
        "--input-b",
        "b.png",
        "--output",
        "o.png",
        "--background-border-width",
        "6",
      ]),
    ).toThrow(/require --validate-background/);
    expect(() =>
      parseCli([
        "reconstruct",
        "--input-a",
        "a.png",
        "--input-b",
        "b.png",
        "--output",
        "o.png",
        "--background-threshold",
        "0.1",
      ]),
    ).toThrow(/require --validate-background/);
  });

  it("accepts background validation flags with --validate-background", () => {
    const parsed = parseCli([
      "reconstruct",
      "--input-a",
      "a.png",
      "--input-b",
      "b.png",
      "--output",
      "o.png",
      "--validate-background",
      "--background-border-width",
      "6",
      "--background-threshold",
      "0.1",
    ]);
    if (parsed.command !== "reconstruct") return;
    expect(parsed.values.validateBackground).toBe(true);
    expect(parsed.values.backgroundBorderWidth).toBe(6);
    expect(parsed.values.backgroundThreshold).toBe(0.1);
  });

  it("parses declared backgrounds into sRGB colors", () => {
    const parsed = parseCli([
      "reconstruct",
      "--input-a",
      "a.png",
      "--input-b",
      "b.png",
      "--output",
      "o.png",
      "--background-a",
      "255,255,255",
      "--background-b",
      "0,0,0",
    ]);
    if (parsed.command !== "reconstruct") return;
    expect(parsed.values.backgroundMode).toBe("declared");
    expect(parsed.values.backgroundA).toEqual({ r: 255, g: 255, b: 255 });
    expect(parsed.values.backgroundB).toEqual({ r: 0, g: 0, b: 0 });
  });

  it("rejects unsupported --background values", () => {
    expect(() =>
      parseCli([
        "reconstruct",
        "--input-a",
        "a.png",
        "--input-b",
        "b.png",
        "--output",
        "o.png",
        "--background",
        "magic",
      ]),
    ).toThrow(CliUsageError);
  });

  it("requires threshold-low and threshold-high together", () => {
    expect(() =>
      parseCli([
        "reconstruct",
        "--input-a",
        "a.png",
        "--input-b",
        "b.png",
        "--output",
        "o.png",
        "--threshold-low",
        "0.1",
      ]),
    ).toThrow(/--threshold-low and --threshold-high/);
  });

  it("requires threshold-low to be strictly below threshold-high", () => {
    expect(() =>
      parseCli([
        "reconstruct",
        "--input-a",
        "a.png",
        "--input-b",
        "b.png",
        "--output",
        "o.png",
        "--threshold-low",
        "0.9",
        "--threshold-high",
        "0.1",
      ]),
    ).toThrow(/strictly less/);
  });

  it("parses threshold options", () => {
    const parsed = parseCli([
      "reconstruct",
      "--input-a",
      "a.png",
      "--input-b",
      "b.png",
      "--output",
      "o.png",
      "--threshold-low",
      "0.05",
      "--threshold-high",
      "0.95",
    ]);
    if (parsed.command !== "reconstruct") return;
    expect(parsed.values.threshold).toEqual({ alphaLow: 0.05, alphaHigh: 0.95 });
  });

  it("requires noise-connectivity to come with noise-removal", () => {
    expect(() =>
      parseCli([
        "reconstruct",
        "--input-a",
        "a.png",
        "--input-b",
        "b.png",
        "--output",
        "o.png",
        "--noise-connectivity",
        "8",
      ]),
    ).toThrow(/--noise-connectivity requires --noise-removal/);
  });

  it("parses noise removal with connectivity", () => {
    const parsed = parseCli([
      "reconstruct",
      "--input-a",
      "a.png",
      "--input-b",
      "b.png",
      "--output",
      "o.png",
      "--noise-removal",
      "4",
      "--noise-connectivity",
      "8",
    ]);
    if (parsed.command !== "reconstruct") return;
    expect(parsed.values.noiseRemoval).toBe(4);
    expect(parsed.values.noiseConnectivity).toBe(8);
  });

  it("rejects an even median filter window", () => {
    expect(() =>
      parseCli([
        "reconstruct",
        "--input-a",
        "a.png",
        "--input-b",
        "b.png",
        "--output",
        "o.png",
        "--median-filter",
        "4",
      ]),
    ).toThrow(/odd/);
  });

  it("parses structuring elements", () => {
    const parsed = parseCli([
      "reconstruct",
      "--input-a",
      "a.png",
      "--input-b",
      "b.png",
      "--output",
      "o.png",
      "--morphology-open",
      "disk,3",
      "--morphology-closing",
      "cross,1",
    ]);
    if (parsed.command !== "reconstruct") return;
    expect(parsed.values.morphology).toEqual({
      opening: { shape: "disk", radius: 3 },
      closing: { shape: "cross", radius: 1 },
    });
  });

  it("requires a background for decontamination strength flags", () => {
    expect(() =>
      parseCli([
        "reconstruct",
        "--input-a",
        "a.png",
        "--input-b",
        "b.png",
        "--output",
        "o.png",
        "--decontaminate-strength",
        "0.5",
      ]),
    ).toThrow(/--decontaminate-background/);
  });

  it("parses decontamination options", () => {
    const parsed = parseCli([
      "reconstruct",
      "--input-a",
      "a.png",
      "--input-b",
      "b.png",
      "--output",
      "o.png",
      "--decontaminate-background",
      "10,20,30",
      "--decontaminate-strength",
      "0.7",
      "--decontaminate-distance",
      "0.2",
    ]);
    if (parsed.command !== "reconstruct") return;
    expect(parsed.values.decontamination).toEqual({
      background: { r: 10, g: 20, b: 30 },
      strength: 0.7,
      distanceThreshold: 0.2,
    });
  });

  it("requires --trim-threshold to come with --trim", () => {
    expect(() =>
      parseCli([
        "reconstruct",
        "--input-a",
        "a.png",
        "--input-b",
        "b.png",
        "--output",
        "o.png",
        "--trim-threshold",
        "0.01",
      ]),
    ).toThrow(/--trim-threshold requires --trim/);
  });

  it("parses trim with a custom threshold", () => {
    const parsed = parseCli([
      "reconstruct",
      "--input-a",
      "a.png",
      "--input-b",
      "b.png",
      "--output",
      "o.png",
      "--trim",
      "--trim-threshold",
      "0.5",
    ]);
    if (parsed.command !== "reconstruct") return;
    expect(parsed.values.trim).toBe(true);
    expect(parsed.values.trimThreshold).toBe(0.5);
  });

  it("rejects unknown flags", () => {
    expect(() =>
      parseCli([
        "reconstruct",
        "--input-a",
        "a.png",
        "--input-b",
        "b.png",
        "--output",
        "o.png",
        "--bogus",
        "1",
      ]),
    ).toThrow(CliUsageError);
  });

  it("rejects verbose and quiet together", () => {
    expect(() =>
      parseCli([
        "reconstruct",
        "--input-a",
        "a.png",
        "--input-b",
        "b.png",
        "--output",
        "o.png",
        "--verbose",
        "--quiet",
      ]),
    ).toThrow(/--verbose and --quiet/);
  });
});

describe("parseCli analyze validation", () => {
  it("requires the input flag", () => {
    expect(() => parseCli(["analyze"])).toThrow(CliUsageError);
  });

  it("parses a minimal valid invocation", () => {
    const parsed = parseCli(["analyze", "--input", "a.png"]);
    expect(parsed.command).toBe("analyze");
    if (parsed.command !== "analyze") return;
    expect(parsed.values.input).toBe("a.png");
    expect(parsed.values.strategy).toBe("border-mean");
  });

  it("parses strategy, border width, and histogram bins", () => {
    const parsed = parseCli([
      "analyze",
      "--input",
      "a.png",
      "--strategy",
      "histogram-peak",
      "--border-width",
      "6",
      "--histogram-bins",
      "64",
    ]);
    if (parsed.command !== "analyze") return;
    expect(parsed.values.strategy).toBe("histogram-peak");
    expect(parsed.values.borderWidth).toBe(6);
    expect(parsed.values.histogramBins).toBe(64);
  });

  it("accepts positive integer histogram bins", () => {
    const parsed = parseCli(["analyze", "--input", "a.png", "--histogram-bins", "32"]);
    if (parsed.command !== "analyze") return;
    expect(parsed.values.histogramBins).toBe(32);
  });

  it("rejects non-integer histogram bins", () => {
    expect(() => parseCli(["analyze", "--input", "a.png", "--histogram-bins", "5.5"])).toThrow(
      /expects an integer/,
    );
  });

  it("rejects non-numeric histogram bins", () => {
    expect(() => parseCli(["analyze", "--input", "a.png", "--histogram-bins", "abc"])).toThrow(
      CliUsageError,
    );
  });

  it("rejects histogram bins outside the supported range", () => {
    expect(() => parseCli(["analyze", "--input", "a.png", "--histogram-bins", "1"])).toThrow(
      /range 2-4096/,
    );
    expect(() => parseCli(["analyze", "--input", "a.png", "--histogram-bins", "5000"])).toThrow(
      /range 2-4096/,
    );
  });

  it("rejects unsupported strategies", () => {
    expect(() => parseCli(["analyze", "--input", "a.png", "--strategy", "magic"])).toThrow(
      CliUsageError,
    );
  });

  it("rejects verbose and quiet together", () => {
    expect(() => parseCli(["analyze", "--input", "a.png", "--verbose", "--quiet"])).toThrow(
      /--verbose and --quiet/,
    );
  });
});
