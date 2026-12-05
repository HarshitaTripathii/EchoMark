// ─────────────────────────────────────────────────────────────
// THE WATCHER — lives inside the x.com page (ISOLATED world,
// a private room where page scripts can't touch us).
//
// Milestone 1 job: say hello.
// Milestone 2 job: wake up the bookmarks sync, which listens to
// the page hook and builds your Library.
//
// Real "reading detection" still waits for Milestone 4.
// ─────────────────────────────────────────────────────────────

import { SETTINGS } from "../settings";
import "./bookmarks-sync"; // wakes itself up — it listens on its own
import "./reading-watcher"; // Milestone 4: detects reading moments
import "./toaster"; // imported by reading-watcher, kept for clarity

console.log("[EchoMark] 👀 Watcher is alive on this X page.");
console.log("[EchoMark] Tuning panel it obeys:", SETTINGS);
