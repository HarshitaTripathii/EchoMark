// ─────────────────────────────────────────────────────────────
// The builder — turns our TypeScript into files Chrome can load.
//
// How to run:   bun run build
// Result:       the "dist" folder — load THAT in chrome://extensions
//
// Why a fresh build every time? So no stale file ever sneaks
// into the extension. Clean in, clean out.
// ─────────────────────────────────────────────────────────────

import { cpSync, rmSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dir, "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const SRC_DIR = path.join(ROOT, "src");
const DIST_DIR = path.join(ROOT, "dist");

// 1. Wipe the old build
rmSync(DIST_DIR, { recursive: true, force: true });

// 2. Copy everything from public/ (manifest, icons, popup page)
cpSync(PUBLIC_DIR, DIST_DIR, { recursive: true });

// 3. Compile our three brains, each to its own home.
//    The "as" name must match what manifest.json declares:
//      background.ts → background.js
//      watcher.ts    → content.js   (the manifest's content script)
//      popup.ts      → popup.js     (sits next to popup.html)
const jobs = [
  { in: path.join(SRC_DIR, "background/background.ts"), out: DIST_DIR, as: "background.js" },
  { in: path.join(SRC_DIR, "content/watcher.ts"), out: DIST_DIR, as: "content.js" },
  { in: path.join(SRC_DIR, "content/page-hook.ts"), out: DIST_DIR, as: "page-hook.js" },
  { in: path.join(SRC_DIR, "popup/popup.ts"), out: path.join(DIST_DIR, "popup"), as: "popup.js" },
  { in: path.join(SRC_DIR, "saves/saves.ts"), out: path.join(DIST_DIR, "saves"), as: "saves.js" },
];

for (const job of jobs) {
  const result = await Bun.build({
    entrypoints: [job.in],
    outdir: job.out,
    naming: job.as,
    target: "browser",
  });

  if (!result.success) {
    console.error(`[build] FAILED: ${job.in}`);
    for (const log of result.logs) console.error(log);
    process.exit(1);
  }
  console.log(`[build] ok → ${path.relative(ROOT, job.out)}`);
}

console.log("\n[build] DONE ✅");
console.log("[build] Next: open chrome://extensions → Developer mode ON →");
console.log("[build] 'Load unpacked' → choose the folder: echomark/dist");

// 4. wrap the finished dist into echomark-dist.zip for easy carrying
import { makeZip } from "./package";
makeZip();
