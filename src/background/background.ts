// ─────────────────────────────────────────────────────────────
// The background brain (service worker) — quiet coordinator.
//
// Milestone 2 jobs:
//   • receive captured bookmark pages and store them in the Library
//   • answer "how big is my Library?" for the popup
//   • remember how X asks for bookmarks (for a future upgrade)
// ─────────────────────────────────────────────────────────────

import { SETTINGS } from "../settings";
import { db } from "../library/db";
import { parseBookmarksJson, SavedTweet } from "../library/parse";
import { buildTopics } from "../library/topics";

chrome.runtime.onInstalled.addListener((details) => {
  const reason = details.reason; // "install" or "update"
  const version = chrome.runtime.getManifest().version;
  console.log(`[EchoMark] ${reason === "install" ? "Installed" : "Updated"}! v${version}`);

  // save the tuning panel so every part of EchoMark can read it
  chrome.storage.local.set({ echomarkSettings: SETTINGS }, () => {
    console.log("[EchoMark] Default settings saved:", SETTINGS);
  });
});

// ── the post office: every part of EchoMark talks through here ──
chrome.runtime.onMessage.addListener((message: any, _sender, sendResponse) => {
  // "give me the tuning panel"
  if (message === "get-settings") {
    chrome.storage.local.get(["echomarkSettings"], (saved: any) => {
      sendResponse(saved.echomarkSettings ?? SETTINGS);
    });
    return true;
  }

  // "how big is my Library?" (the popup asks this)
  if (message === "get-library") {
    (async () => {
      const count = await db.saves.count();
      const saved = await chrome.storage.local.get(["echomarkLastSync"]);
      sendResponse({ count, lastSyncAt: saved.echomarkLastSync ?? null });
    })();
    return true;
  }

  // "what are my topics?" (the popup asks this — Milestone 3)
  if (message === "get-topics") {
    (async () => {
      const topics = await buildTopics();
      sendResponse(topics);
    })();
    return true;
  }

  // a page of bookmarks arrived from the watcher
  if (message?.kind === "bookmarks-response") {
    (async () => {
      const tweets = parseBookmarksJson(message.body);
      const stored = await saveNewTweets(tweets);
      await chrome.storage.local.set({ echomarkLastSync: Date.now() });
      const total = await db.saves.count();
      console.log(
        `[EchoMark] captured page: ${tweets.length} tweets, ${stored} new → Library total: ${total}`
      );
      if (tweets.length === 0) {
        console.log("[EchoMark] ⚠️ a page arrived but the parser found 0 tweets");
        console.log(`[EchoMark] 🔬 shape: ${describeShape(message.body)}`);
      }
      sendResponse({ stored, total });
    })();
    return true;
  }

  // remember how X asks for bookmarks (future upgrade material)
  if (message?.kind === "bookmarks-request") {
    chrome.storage.local.set({
      echomarkRequest: { url: message.url, headers: message.headers },
    });
    sendResponse(true);
  }

  return false;
});

// ── a shape describer: when the parser finds 0 tweets, we log a
// ── compact description of what X ACTUALLY sent, so the builder
// ── can adjust the parser without seeing the whole file. ──────
function describeShape(json: any): string {
  try {
    const data = json?.data ?? {};
    const rootKeys = Object.keys(data);
    const timeline = rootKeys.length ? data[rootKeys[0]]?.timeline : undefined;
    const instructions = timeline?.instructions ?? [];
    const types = instructions.map((i: any) => i.type).join(", ");
    const addEntries = instructions.find((i: any) => Array.isArray(i.entries));
    const firstEntry = addEntries?.entries?.[0] ?? {};
    const content = firstEntry?.content ?? {};
    const itemKeys = content.itemContent ? Object.keys(content.itemContent) : [];
    return [
      `data keys: [${rootKeys.join(", ")}]`,
      `instruction types: [${types}]`,
      `entry content type: ${content.__typename ?? "none"}`,
      `itemContent keys: [${itemKeys.slice(0, 12).join(", ")}]`,
    ].join(" | ");
  } catch {
    return "shape unknown (could not read)";
  }
}

// ── store only the tweets we don't have yet ────────────────────
async function saveNewTweets(tweets: SavedTweet[]): Promise<number> {
  if (tweets.length === 0) return 0;

  // ask the Library which of these we already have
  const existing = await db.saves.bulkGet(tweets.map((t) => t.id));

  let newCount = 0;
  const batch = tweets.map((tweet, i) => {
    if (!existing[i]) newCount++;
    return { ...tweet, savedAt: Date.now() };
  });

  await db.saves.bulkPut(batch);
  return newCount;
}
