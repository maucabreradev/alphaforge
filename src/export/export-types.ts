import type { AlphaChannelData } from "../reconstruction/index.js";
import type { ForegroundImageData } from "../reconstruction/index.js";

/**
 * Options for {@link exportPng}.
 */
export interface ExportPngOptions {
  /**
   * Reconstructed foreground image in linear RGB color space.
   */
  readonly foreground: ForegroundImageData;

  /**
   * Reconstructed alpha channel in the range [0, 1].
   */
  readonly alpha: AlphaChannelData;

  /**
   * Destination file path for the PNG output.
   */
  readonly path: string;
}

/**
 * Result of a successful PNG export.
 */
export interface ExportResult {
  /**
   * Path to the written PNG file.
   */
  readonly path: string;

  /**
   * Size of the written PNG file in bytes.
   */
  readonly bytes: number;
}
