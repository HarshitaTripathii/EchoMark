// ─────────────────────────────────────────────────────────────
// The icon maker — draws the EchoMark logo with pure code.
// No design tools, no downloads. Just math.
//
// The logo: a bookmark dot with two echo rings spreading out,
// on X's dark navy background, in X blue.
//
// How to run:  bun run icons
// ─────────────────────────────────────────────────────────────

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const SIZES = [16, 32, 48, 128];
const OUT_DIR = path.resolve(import.meta.dir, "../public/icons");

// our colors
const BG = [21, 32, 43]; // dark navy (X dark theme)
const BLUE = [29, 155, 240]; // X blue

// ── tiny PNG writer ───────────────────────────────────────────
// A PNG file is: signature + chunks (IHDR, IDAT, IEND).
// We build each chunk by hand. It's simpler than it sounds.

function crc32(buf: Buffer): number {
  // the standard PNG checksum — a fixed little machine
  let c: number;
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = (table[(c ^ buf[i]!) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function makePng(size: number): Buffer {
  const cx = size / 2;
  const cy = size / 2;
  const corner = size * 0.22; // rounded corners of the square

  // raw pixels: PNG wants each row to start with a filter byte (0 = none)
  const raw = Buffer.alloc(size * (size * 4 + 1));

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    for (let x = 0; x < size; x++) {
      const i = rowStart + 1 + x * 4;

      // ── test 1: are we inside the rounded square? ──
      const qx = Math.abs(x - cx + 0.5) - (size / 2 - corner);
      const qy = Math.abs(y - cy + 0.5) - (size / 2 - corner);
      const edgeDist =
        Math.min(Math.max(qx, qy), 0) +
        Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) -
        corner;
      const inside = edgeDist <= 0;

      // ── test 2: echo drawing ──
      const d = Math.hypot(x - cx + 0.5, y - cy + 0.5) / size;

      let red = BG[0]!;
      let green = BG[1]!;
      let blue = BG[2]!;

      // the bookmark dot in the middle (full blue)
      if (d < 0.11) {
        red = BLUE[0]!;
        green = BLUE[1]!;
        blue = BLUE[2]!;
      }
      // first echo ring (65% blue)
      else if (Math.abs(d - 0.28) < 0.035) {
        red = BG[0]! + (BLUE[0]! - BG[0]!) * 0.65;
        green = BG[1]! + (BLUE[1]! - BG[1]!) * 0.65;
        blue = BG[2]! + (BLUE[2]! - BG[2]!) * 0.65;
      }
      // second, fainter echo ring (40% blue)
      else if (Math.abs(d - 0.42) < 0.028) {
        red = BG[0]! + (BLUE[0]! - BG[0]!) * 0.4;
        green = BG[1]! + (BLUE[1]! - BG[1]!) * 0.4;
        blue = BG[2]! + (BLUE[2]! - BG[2]!) * 0.4;
      }

      raw[i] = Math.round(red);
      raw[i + 1] = Math.round(green);
      raw[i + 2] = Math.round(blue);
      raw[i + 3] = inside ? 255 : 0; // transparent outside the rounded square
    }
  }

  // ── assemble the PNG ──
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); // width
  ihdr.writeUInt32BE(size, 4); // height
  ihdr[8] = 8; // bits per channel
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const idat = deflateSync(raw); // squeeze the pixels

  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ── draw all four sizes ───────────────────────────────────────
mkdirSync(OUT_DIR, { recursive: true });

for (const size of SIZES) {
  const filePath = path.join(OUT_DIR, `icon-${size}.png`);
  writeFileSync(filePath, makePng(size));
  console.log(`[icons] drew icon-${size}.png`);
}

console.log("[icons] DONE ✅");
