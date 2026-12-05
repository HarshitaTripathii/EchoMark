// ─────────────────────────────────────────────────────────────
// THE READING WATCHER — the silence between toasts.
//
// It quietly waits for the one true signal of interest:
// YOU STOPPED SCROLLING. A stopped feed means reading eyes.
//
// When you pause on a post for readingPauseSeconds:
//   1. find the post nearest the center of your screen
//   2. read its text and author
//   3. ask the brain: "is this a topic they save?" (the 50% rule)
//   4. if the brain says yes → offer it to the Toast (Milestone 5)
//
// It never speaks while you scroll. Silence while moving,
// attention only while still. That is the whole philosophy.
// ─────────────────────────────────────────────────────────────

import { SETTINGS } from "../settings";
import { onBookmarksPage, stillConnected } from "./bookmarks-sync";
import { tryToast } from "./toaster";

let lastScrollAt = Date.now(); // "recently moved" stamp
let lastAnalyzedId: string | null = null; // don't analyze the same post twice

// ── 1. feel every scroll (even inside X's inner scroller) ─────
// scroll events don't bubble up to the window normally — but they
// DO pass through during the "capture" phase. That's the trick.
window.addEventListener(
  "scroll",
  () => {
    lastScrollAt = Date.now();
    lastAnalyzedId = null; // movement = a fresh reading pause can begin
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

// ── 3. the analysis: ask the brain about this post ────────────
function analyzeReadingMoment(tweet: { id: string; handle: string; text: string }) {
  console.log("[EchoMark] 👓 reading moment — asking the brain about this post…");

  try {
    chrome.runtime.sendMessage(
      { kind: "analyze-tweet", text: tweet.text, handle: tweet.handle, id: tweet.id },
      (reply: any) => {
        if (chrome.runtime.lastError || !reply) return;
        const matches = reply.matches ?? [];

        if (matches.length === 0) {
          // silence is the polite response to "no match"
          console.log("[EchoMark] no strong match — staying quiet");
          return;
        }

        console.log("[EchoMark] match found — offering it to the Toast");
        tryToast(matches);
      }
    );
  } catch {
    /* ghost — ignore */
  }
}

// ── 4. the heartbeat: once a second, check "are they reading?" ─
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
