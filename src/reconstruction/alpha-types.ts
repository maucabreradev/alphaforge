import type { ReconstructionInput } from "./reconstruction-types.js";

/**
 * Options for {@link reconstructAlpha}.
 */
export interface ReconstructAlphaOptions {
  readonly input1: ReconstructionInput;
  readonly input2: ReconstructionInput;
}

/**
 * A single-channel alpha image produced by alpha reconstruction.
 *
 * Each pixel stores a scalar alpha value in the range [0, 1]. The alpha is
 * linear and is not associated with a specific file path.
 */
export interface AlphaChannelData {
  readonly width: number;
  readonly height: number;
  readonly channels: 1;
  readonly format: "alpha";
  readonly data: Float32Array;
}
