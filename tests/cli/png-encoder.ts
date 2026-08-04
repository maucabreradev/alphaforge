import { deflateSync } from "node:zlib";
import { writeFile } from "node:fs/promises";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type);
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, data.length);
  const body = new Uint8Array(typeBytes.length + data.length);
  body.set(typeBytes);
  body.set(data, typeBytes.length);
  const crc = new Uint8Array(4);
  new DataView(crc.buffer).setUint32(0, crc32(body));
  const out = new Uint8Array(length.length + body.length + crc.length);
  out.set(length);
  out.set(body, length.length);
  out.set(crc, length.length + body.length);
  return out;
}

const SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

/**
 * Write an RGBA8 image to a PNG file using only Node built-ins.
 *
 * Produces valid color-type-6 (RGBA) PNGs that loadImage can decode. Used to
 * build integration fixtures deterministically without external tools.
 */
export async function writeRgbaPng(
  path: string,
  image: { width: number; height: number; data: Uint8Array },
): Promise<void> {
  const { width, height, data } = image;
  if (width <= 0 || height <= 0) {
    throw new Error("PNG dimensions must be positive.");
  }
  if (data.length !== width * height * 4) {
    throw new Error("PNG data length does not match width * height * 4.");
  }

  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = new Uint8Array(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    raw.set(data.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }

  const idat = deflateSync(raw);
  const png = new Uint8Array(
    SIGNATURE.length +
      chunk("IHDR", ihdr).length +
      chunk("IDAT", idat).length +
      chunk("IEND", new Uint8Array(0)).length,
  );
  let offset = 0;
  for (const part of [
    SIGNATURE,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", new Uint8Array(0)),
  ]) {
    png.set(part, offset);
    offset += part.length;
  }

  await writeFile(path, png);
}
