// ─────────────────────────────────────────────────────────────
// THE READING WATCHER — Milestone 4.
//
// It quietly waits for the one true signal of interest:
// YOU STOPPED SCROLLING. A stopped feed means reading eyes.
//
// When you pause on a post for readingPauseSeconds:
//   1. find the post nearest the center of your screen
//   2. read its text and author
//   3. ask the background brain: "is this a topic they save?"
//   4. show a small debug readout (the real toast is Milestone 5)
//
// It never speaks while you scroll. Silence while moving,
// attention only while still. That is the whole philosophy.
// ─────────────────────────────────────────────────────────────

import { SETTINGS } from "../settings";
import { onBookmarksPage, stillConnected } from "./bookmarks-sync";

let lastScrollAt = Date.now(); // "recently moved" stamp
let lastAnalyzedId: string | null = null; // don't analyze the same post twice
let debugPill: HTMLDivElement | null = null;
let debugPillTimer: number | undefined;

// ── 1. feel every scroll (even inside X's inner scroller) ─────
// scroll events don't bubble up to the window normally — but they
// DO pass through during the "capture" phase. That's the trick.
window.addEventListener(
  "scroll",
  () => {
    lastScrollAt = Date.now();
    lastAnalyzedId = null; // movement = a fresh reading pause can begin
    removeDebugPill(); // reading interrupted — hide the readout
  },
  true // capture: catches scrolls from inner containers too
);

// ── 2. find the post closest to the center of the screen ──────
function findCenterTweet(): { id: string; handle: string; text: string } | null {
  const articles = document.querySelectorAll('article[data-testid="tweet"]');
  if (articles.length === 0) return null;

  const centerY = window.innerHeight / 2;
  let best: Element | null = null;
  let bestDistance = Infinity;

  for (const article of articles) {
    const rect = article.getBoundingClientRect();
    if (rect.height === 0) continue; // hidden/virtualized placeholder
    const distance = Math.abs(rect.top + rect.height / 2 - centerY);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = article;
    }
  }

  if (!best) return null;

  // the text of the post (selector proven by battle-tested scrapers)
  const text = (best.querySelector('[data-testid="tweetText"]') as HTMLElement)?.innerText ?? "";

  // the author + id come from the post's own permalink
  const href = best.querySelector('a[href*="/status/"]')?.getAttribute("href") ?? "";
  const match = href.match(/^\/?([^/]+)\/status\/(\d+)/);

  return {
    id: match?.[2] ?? "",
    handle: match?.[1] ?? "",
    text,
  };
}

// ── 3. the debug readout (bottom-left, gray, humble) ───────────
function showDebugPill(text: string) {
  removeDebugPill();
  debugPill = document.createElement("div");
  debugPill.textContent = text;
  Object.assign(debugPill.style, {
    position: "fixed",
    bottom: "16px",
    left: "16px",
    zIndex: "9999",
    background: "#15202b",
    color: "#8899a6",
    border: "1px solid #5b7083",
    borderRadius: "12px",
    padding: "8px 12px",
    font: "12px system-ui, sans-serif",
    boxShadow: "0 4px 12px rgba(0,0,0,0.4)",
    maxWidth: "300px",
  } satisfies Partial<CSSStyleDeclaration>);
  document.body.appendChild(debugPill);

  debugPillTimer = window.setTimeout(removeDebugPill, SETTINGS.toastLifetimeSeconds * 1000);
}

function removeDebugPill() {
  if (debugPillTimer) {
    clearTimeout(debugPillTimer);
    debugPillTimer = undefined;
  }
  debugPill?.remove();
  debugPill = null;
}

// ── 4. the analysis: ask the brain about this post ────────────
function analyzeReadingMoment(tweet: { id: string; handle: string; text: string }) {
  console.log("[EchoMark] 👓 reading moment — asking the brain about this post…");

  try {
    chrome.runtime.sendMessage(
      { kind: "analyze-tweet", text: tweet.text, handle: tweet.handle, id: tweet.id },
      (reply: any) => {
        if (chrome.runtime.lastError || !reply) return;
        const matches = reply.matches ?? [];

        if (matches.length === 0) {
          showDebugPill("📖 read a post — no strong match in your saves");
          return;
        }

        const top = matches[0];
        const prefix = top.kind === "author" ? "@" : "";
        showDebugPill(`📖 ${prefix}${top.keyword} — ${top.strength}% match · you have ${top.count} saves on this`);
      }
    );
  } catch {
    /* ghost — ignore */
  }
}

// ── 5. the heartbeat: once a second, check "are they reading?" ─
setInterval(() => {
  if (!stillConnected()) return; // ghost check
  if (document.visibilityState !== "visible") return; // tab in background
  if (onBookmarksPage()) return; // syncing there — stay quiet

  const idleMs = Date.now() - lastScrollAt;
  const paused = idleMs >= SETTINGS.readingPauseSeconds * 1000;
  if (!paused) return;

  const tweet = findCenterTweet();
  if (!tweet || tweet.text.length === 0) return; // no real post under the eyes
  if (tweet.id && tweet.id === lastAnalyzedId) return; // already judged this one
  lastAnalyzedId = tweet.id || `no-id-${Date.now()}`;

  analyzeReadingMoment(tweet);
}, 1000);
