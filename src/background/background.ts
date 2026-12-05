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
import { buildTopics, extractWords } from "../library/topics";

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
      const topics = await buildTopics(); // friendly defaults
      sendResponse(topics);
    })();
    return true;
  }

  // "what is the user reading right now?" (the Watcher asks this)
  // Runs YOUR matching rule: how much of this current post's words
  // echo one of your saved topics ("more than half related").
  if (message?.kind === "analyze-tweet") {
    (async () => {
      const text: string = message.text ?? "";
      const handle: string = (message.handle ?? "").toLowerCase();
      const tweetWords = new Set(extractWords(text));

      // only SERIOUS topics qualify (the strict toast threshold)
      const topics = await buildTopics(SETTINGS.minSavesPerTopic, 50);

      const matches: {
        keyword: string;
        kind: string;
        strength: number;
        count: number;
      }[] = [];

      for (const topic of topics) {
        // an author you save a lot — reading their post counts as a match
        if (topic.kind === "author") {
          if (handle && handle === topic.keyword) {
            matches.push({ keyword: topic.keyword, kind: "author", strength: 60, count: topic.count });
          }
          continue;
        }

        // build the topic's combined vocabulary from its member saves
        const memberTweets = await db.saves.bulkGet(topic.tweetIds);
        const topicWords = new Set<string>();
        for (const member of memberTweets) {
          if (!member) continue;
          for (const word of extractWords(member.text)) topicWords.add(word);
        }

        // YOUR rule: how much of the current post belongs to this topic
        if (tweetWords.size === 0) continue;
        let hits = 0;
        for (const word of tweetWords) {
          if (topicWords.has(word)) hits++;
        }
        const strength = Math.round((hits / tweetWords.size) * 100);

        if (strength >= SETTINGS.matchStrengthPercent) {
          matches.push({ keyword: topic.keyword, kind: "word", strength, count: topic.count });
        }
      }

      matches.sort((a, b) => b.strength - a.strength);

      console.log(
        `[EchoMark] 📖 reading moment — ${matches.length} topic match(es)` +
          (matches.length
            ? ": " + matches.map((m) => `${m.kind === "author" ? "@" : ""}${m.keyword} ${m.strength}% (${m.count} saves)`).join(", ")
            : "")
      );

      sendResponse({ matches });
    })();
    return true;
  }

  // ── THE TOAST GATES (Milestone 5) ──────────────────────────
  // The Toast asks "may I speak about this topic?" The brain holds
  // the long-term quiet map; ignoring sleeps a topic for a day,
  // clicking sleeps it for a week. The reminder that WORKED gets
  // rewarded with silence.

  if (message?.kind === "toast-request") {
    (async () => {
      const key = `${message.kindOf}:${message.topic}`;
      const saved: any = await chrome.storage.local.get(["echomarkQuiet", "echomarkLastToastAt"]);
      const quiet: Record<string, number> = saved.echomarkQuiet ?? {};
      const now = Date.now();

      // gate: is this topic sleeping? (clicked recently, or ignored recently)
      if ((quiet[key] ?? 0) > now) {
        sendResponse({ allowed: false, reason: "sleeping" });
        return;
      }

      // gate: enough time since ANY toast? (global politeness gap)
      const lastToastAt: number = saved.echomarkLastToastAt ?? 0;
      if (now - lastToastAt < SETTINGS.minGapBetweenToastsMinutes * 60_000) {
        sendResponse({ allowed: false, reason: "gap" });
        return;
      }

      // approved — assume IGNORED for now: the topic sleeps 24h.
      // (if the user clicks the toast, "toast-clicked" extends it to 7 days)
      quiet[key] = now + SETTINGS.quietAfterIgnoreHours * 3_600_000;
      await chrome.storage.local.set({ echomarkQuiet: quiet, echomarkLastToastAt: now });
      console.log(`[EchoMark] 🔔 toast approved: ${key} (sleeps ${SETTINGS.quietAfterIgnoreHours}h unless clicked)`);
      sendResponse({ allowed: true });
    })();
    return true;
  }

  // the user CLICKED the toast — the reminder worked. Reward: long silence.
  if (message?.kind === "toast-clicked") {
    (async () => {
      const key = `${message.kindOf}:${message.topic}`;
      const saved: any = await chrome.storage.local.get(["echomarkQuiet"]);
      const quiet: Record<string, number> = saved.echomarkQuiet ?? {};
      quiet[key] = Date.now() + SETTINGS.quietAfterClickDays * 86_400_000;
      await chrome.storage.local.set({ echomarkQuiet: quiet });
      console.log(`[EchoMark] 🔔 topic ${key} was VISITED — sleeping ${SETTINGS.quietAfterClickDays} days`);
      sendResponse(true);
    })();
    return true;
  }

  // the saves page asks: "show me this topic's posts" (the toast click)
  if (message?.kind === "get-topic-tweets") {
    (async () => {
      const topics = await buildTopics(SETTINGS.minSavesPerTopic, 100);
      const topic = topics.find(
        (t) => t.keyword === message.topic && t.kind === message.kindOf
      );
      if (!topic) {
        sendResponse({ tweets: [] });
        return;
      }
      const records = (await db.saves.bulkGet(topic.tweetIds)).filter(
        (r) => r !== undefined
      );
      // newest saves first
      records.sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
      console.log(`[EchoMark] saves page: ${records.length} posts for ${message.kindOf}:${message.topic}`);
      sendResponse({ tweets: records });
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
