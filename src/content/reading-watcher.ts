import { browser } from "wxt/browser";
import type { ContentScriptContext } from "wxt/utils/content-script-context";
import { sendMessage } from "../lib/messages";
import { DEFAULT_SETTINGS, type Settings } from "../lib/settings";
import type { Match } from "../lib/types";
import { onBookmarksPage } from "./page";
import { tryToast } from "./toast-store";

function findCenterTweet(): {
  id: string;
  handle: string;
  text: string;
} | null {
  const articles = document.querySelectorAll('article[data-testid="tweet"]');
  if (articles.length === 0) return null;

  const centerY = window.innerHeight / 2;
  let best: Element | null = null;
  let bestDistance = Infinity;

  for (const article of articles) {
    const rect = article.getBoundingClientRect();
    if (rect.height === 0) continue;
    const distance = Math.abs(rect.top + rect.height / 2 - centerY);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = article;
    }
  }

  if (!best) return null;

  const text =
    (best.querySelector('[data-testid="tweetText"]') as HTMLElement | null)
      ?.innerText ?? "";
  const href =
    best.querySelector('a[href*="/status/"]')?.getAttribute("href") ?? "";
  const match = href.match(/^\/?([^/]+)\/status\/(\d+)/);

  return { id: match?.[2] ?? "", handle: match?.[1] ?? "", text };
}

export function setupReadingWatcher(ctx: ContentScriptContext): void {
  let lastScrollAt = Date.now();
  let lastAnalyzedId: string | null = null;
  let settings: Settings = DEFAULT_SETTINGS;

  const refreshSettings = () => {
    sendMessage({ kind: "get-settings" })
      .then((next) => {
        if (next) settings = next;
      })
      .catch(() => {});
  };
  refreshSettings();

  browser.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.echomarkSettings) refreshSettings();
  });

  ctx.addEventListener(
    window,
    "scroll",
    () => {
      lastScrollAt = Date.now();
      lastAnalyzedId = null;
    },
    true,
  );

  ctx.setInterval(() => {
    if (document.visibilityState !== "visible") return;
    if (onBookmarksPage()) return;

    const idleMs = Date.now() - lastScrollAt;
    if (idleMs < settings.readingPauseSeconds * 1000) return;

    const tweet = findCenterTweet();
    if (!tweet || tweet.text.length === 0) return;
    if (tweet.id && tweet.id === lastAnalyzedId) return;
    lastAnalyzedId = tweet.id || `no-id-${Date.now()}`;

    sendMessage({
      kind: "analyze-tweet",
      text: tweet.text,
      handle: tweet.handle,
      id: tweet.id,
    })
      .then((reply) => {
        const matches = (reply?.matches ?? []) as Match[];
        if (matches.length === 0) return;
        tryToast(matches, settings);
      })
      .catch(() => {});
  }, 1000);
}
