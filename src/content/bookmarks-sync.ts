import { browser } from "wxt/browser";
import type { ContentScriptContext } from "wxt/utils/content-script-context";
import { isBackgroundAlive, sendMessage } from "../lib/messages";
import { DEFAULT_SETTINGS, type Settings } from "../lib/settings";
import { onBookmarksPage } from "./page";
import { celebrate, setSyncState } from "./sync-store";

const ONE_HOUR_MS = 60 * 60 * 1000;

let syncing = false;
let cancelRequested = false;
let emptyPagesInARow = 0;
let capturedTotal = 0;
let lastBatchAt = 0;
let settings: Settings = DEFAULT_SETTINGS;

function sleep(ctx: ContentScriptContext, ms: number): Promise<void> {
  return new Promise((resolve) => ctx.setTimeout(resolve, ms));
}

export function stillConnected(): boolean {
  return isBackgroundAlive();
}

function findTheRealScroller(): HTMLElement | null {
  const tweets = document.querySelectorAll<HTMLElement>(
    'article, li div[data-testid="cellInnerDiv"], li',
  );
  if (tweets.length === 0) return null;
  const probe = tweets[Math.floor(tweets.length / 2)];
  let element: HTMLElement | null = probe?.parentElement ?? null;
  while (element && element !== document.body) {
    const style = window.getComputedStyle(element);
    if (style.overflowY === "auto" || style.overflowY === "scroll") {
      if (element.clientHeight > 0) return element;
    }
    element = element.parentElement;
  }
  return null;
}

function scrollDown(): void {
  const scroller = findTheRealScroller();
  if (scroller) scroller.scrollBy({ top: 1200, behavior: "smooth" });
  else window.scrollBy({ top: 1200, behavior: "smooth" });
}

function heartbeat(running: boolean): void {
  sendMessage({ kind: "sync-heartbeat", running, count: capturedTotal }).catch(
    () => {},
  );
}

export function cancelBookmarksSync(): void {
  cancelRequested = true;
}

async function syncBookmarksPage(ctx: ContentScriptContext): Promise<void> {
  if (syncing || !onBookmarksPage()) return;
  syncing = true;
  cancelRequested = false;
  emptyPagesInARow = 0;
  lastBatchAt = 0;

  try {
    const next = await sendMessage({ kind: "get-settings" });
    settings = next ?? DEFAULT_SETTINGS;
  } catch {
    settings = DEFAULT_SETTINGS;
  }

  setSyncState({ running: true, count: capturedTotal });
  heartbeat(true);
  const startedAt = Date.now();

  try {
    for (let page = 0; page < settings.syncMaxPages; page++) {
      if (!ctx.isValid || cancelRequested) break;
      scrollDown();
      await sleep(ctx, settings.syncPauseMs);

      if (cancelRequested) break;
      if (emptyPagesInARow >= 2) break;
      if (
        lastBatchAt > 0 &&
        Date.now() - lastBatchAt > settings.syncPauseMs * 3
      ) {
        break;
      }
      if (Date.now() - startedAt > settings.syncMaxMinutes * 60_000) break;
      if (!onBookmarksPage()) break;
    }

    if (cancelRequested) return;
    await browser.storage.local.set({ echomarkLastFullSync: Date.now() });

    if (capturedTotal === 0) {
      console.log("[EchoMark] sync finished with 0 captured");
      return;
    }

    const saved = await browser.storage.local.get("echomarkIgnitionAt");
    const ignitedAt = (saved.echomarkIgnitionAt as number | undefined) ?? 0;
    if (Date.now() - ignitedAt < 10 * 60_000) {
      await browser.storage.local.remove("echomarkIgnitionAt");
      celebrate(capturedTotal);
    }

    console.log(`[EchoMark] sync finished — ${capturedTotal} saved posts`);
  } catch (error) {
    console.log(
      "[EchoMark] sync failed:",
      error instanceof Error ? error.message : error,
    );
  } finally {
    setSyncState({ running: false, count: capturedTotal });
    heartbeat(false);
    capturedTotal = 0;
    syncing = false;
  }
}

export function setupBookmarksSync(ctx: ContentScriptContext): void {
  ctx.addEventListener(window, "message", (event: MessageEvent) => {
    const data = event.data as any;
    if (event.source !== window || data?.source !== "echomark-hook") return;

    if (data.kind !== "bookmarks-response") return;
    if (!stillConnected()) return;

    lastBatchAt = Date.now();
    sendMessage({ kind: "bookmarks-response", body: data.body })
      .then((reply) => {
        if (!reply) return;
        capturedTotal = reply.total;
        if (!syncing) return;
        if (reply.stored === 0) emptyPagesInARow++;
        else emptyPagesInARow = 0;
        setSyncState({ running: true, count: capturedTotal });
        heartbeat(true);
      })
      .catch(() => {});
  });

  const watchAddress = () => {
    ctx.setInterval(() => {
      if (!stillConnected() || syncing || !onBookmarksPage()) return;
      browser.storage.local
        .get("echomarkLastFullSync")
        .then((saved) => {
          const lastFullSync = (saved.echomarkLastFullSync as number) ?? 0;
          if (lastFullSync === 0 || Date.now() - lastFullSync > ONE_HOUR_MS) {
            syncBookmarksPage(ctx);
          }
        })
        .catch(() => {});
    }, settings.syncCheckEveryMs);
  };

  sendMessage({ kind: "get-settings" })
    .then((next) => {
      if (next) settings = next;
      watchAddress();
    })
    .catch(() => {
      settings = DEFAULT_SETTINGS;
      watchAddress();
    });
}
