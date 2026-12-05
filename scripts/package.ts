// ─────────────────────────────────────────────────────────────
// The packager — wraps the built "dist" folder into ONE zip file
// (echomark-dist.zip) that Windows and Mac open with a single
// right-click → Extract All.
//
// Why our own zip maker? The VM has no zip command, and tar.gz
// needs TWO extraction steps on Windows — which once left the
// user's folder half-updated and broke Chrome. One click now,
// forever.
//
// (Files are DEFLATE-compressed inside the zip — the AI model and
//  engines are heavy, so every squeezed byte counts.)
// ─────────────────────────────────────────────────────────────

import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import path from "node:path";

const ROOT = path.resolve(import.meta.dir, "..");
const DIST_DIR = path.join(ROOT, "dist");
const OUT_FILE = path.join(ROOT, "echomark-dist.zip");

// the same checksum machine the icon maker uses (ZIP format
// requires it to double-check files after copying)
function crc32(buf: Buffer): number {
  let c: number;
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// collect every file under dist/, remembering its zip-style path
// ("popup/popup.html" keeps the folder structure inside the zip)
function walk(dir: string, base = ""): { name: string; abs: string }[] {
  const found: { name: string; abs: string }[] = [];
  for (const item of readdirSync(dir)) {
    const abs = path.join(dir, item);
    if (statSync(abs).isDirectory()) {
      found.push(...walk(abs, base + item + "/"));
    } else {
      found.push({ name: base + item, abs });
    }
  }
  return found;
}

export function makeZip(): void {
  const files = walk(DIST_DIR);
  const localParts: Buffer[] = []; // the actual file data
  const centralParts: Buffer[] = []; // the zip's table of contents
  let offset = 0; // where each file starts inside the zip

  const DOS_DATE = 23585; // just means "2026-01-01" in zip's own calendar

  for (const file of files) {
    const data = readFileSync(file.abs);
    const squeezed = deflateRawSync(data); // raw deflate (zip's dialect)
    const nameBuf = Buffer.from(file.name, "utf8");
    const checksum = crc32(data);

    // ── part 1: local file header (file name + data) ──
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); // zip signature
    local.writeUInt16LE(20, 4); // version
    local.writeUInt16LE(0, 6); // flags: none
    local.writeUInt16LE(8, 8); // method 8 = deflate (squeezed)
    local.writeUInt16LE(0, 10); // time
    local.writeUInt16LE(DOS_DATE, 12); // date
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(squeezed.length, 18); // compressed size
    local.writeUInt32LE(data.length, 22); // real size
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28); // no extra info
    localParts.push(local, nameBuf, squeezed);

    // ── part 2: table-of-contents entry (written later) ──
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); // entry signature
    central.writeUInt16LE(20, 4); // made by version
    central.writeUInt16LE(20, 6); // needed version
    central.writeUInt16LE(0, 8); // flags
    central.writeUInt16LE(8, 10); // method: deflate
    central.writeUInt16LE(0, 12); // time
    central.writeUInt16LE(DOS_DATE, 14); // date
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(squeezed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42); // where this file starts in the zip
    centralParts.push(central, nameBuf);

    offset += 30 + nameBuf.length + squeezed.length;
  }

  const centralBuf = Buffer.concat(centralParts);

  // ── part 3: the end record (says where the contents table is) ──
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); // end signature
  end.writeUInt16LE(files.length, 8); // entries on this disk
  end.writeUInt16LE(files.length, 10); // entries in total
  end.writeUInt32LE(centralBuf.length, 12); // size of the contents table
  end.writeUInt32LE(offset, 16); // where the contents table starts

  writeFileSync(OUT_FILE, Buffer.concat([...localParts, centralBuf, end]));

  const kb = (statSync(OUT_FILE).size / 1024).toFixed(1);
  console.log(`[package] ${files.length} files → echomark-dist.zip (${kb} KB)`);
}
