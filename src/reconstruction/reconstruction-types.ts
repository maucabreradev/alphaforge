import type { LinearImageData } from "../color/index.js";

/**
 * A single observation and its known background for reconstruction stages.
 *
 * This type is shared by both Alpha Reconstruction and the future Foreground
 * Reconstruction stage.
 */
export interface ReconstructionInput {
  readonly observation: LinearImageData;
  readonly background: readonly [number, number, number];
}
