import { browser } from "wxt/browser";
import { db } from "../lib/db";
import {
  getStoredConcepts,
  loadConceptGroups,
  loadFamilies,
} from "../lib/dictionary";
import { analyzeReading } from "../lib/matcher";
import { parseBookmarksJson } from "../lib/parse";
import {
  ensureSettings,
  getSettings,
  getStoredValue,
  saveSettings,
  setStoredValue,
} from "../lib/storage";
import { buildTopicsFromSaves } from "../lib/topics";
import type { BackgroundRequest } from "../lib/messages";
import type { LibraryOverview, SyncStatus, Topic } from "../lib/types";
import { embedBackfill, embedTexts } from "./offscreen";

const LAST_TOAST_KEY = "echomarkLastToastAt";
const QUIET_KEY = "echomarkQuiet";
let lastClearAt = 0;

async function markTopicOpened(topic: string, kindOf: string): Promise<void> {
  const settings = await getSettings();
  const key = `${kindOf}:${topic}`;
  const saved = await browser.storage.local.get(QUIET_KEY);
  const quiet = (saved[QUIET_KEY] as Record<string, number>) ?? {};
  quiet[key] = Date.now() + settings.quietAfterClickDays * 86_400_000;
  await browser.storage.local.set({ [QUIET_KEY]: quiet });
}

async function buildTopicsFor(
  minTweets?: number,
  limit?: number,
): Promise<Topic[]> {
  const [settings, saves, concepts, conceptGroups] = await Promise.all([
    getSettings(),
    db.saves.toArray(),
    getStoredConcepts(),
    loadConceptGroups(),
  ]);
  return buildTopicsFromSaves(saves, {
    minTweets: minTweets ?? settings.topicMinTweetsForDisplay,
    limit: limit ?? settings.topicsShownInPopup,
    clusterSimilarityPercent: settings.clusterSimilarityPercent,
    conceptBucketPercent: settings.conceptBucketPercent,
    conceptMatchPercent: settings.conceptMatchPercent,
    concepts,
    conceptGroups,
  });
}

export async function getSyncStatus(): Promise<SyncStatus> {
  const live = await getStoredValue("echomarkSyncLive", {
    running: false,
    count: 0,
    at: 0,
  });
  const running = live.running && Date.now() - live.at < 90_000;
  return { running, count: running ? live.count : 0 };
}

async function getOverview(): Promise<LibraryOverview> {
  const [count, lastSyncAt, topics, sync] = await Promise.all([
    db.saves.count(),
    getStoredValue<number | null>("echomarkLastSync", null),
    buildTopicsFor(),
    getSyncStatus(),
  ]);
  return {
    count,
    topicCount: topics.length,
    lastSyncAt,
    topics,
    sync,
    version: browser.runtime.getManifest().version,
  };
}

async function saveNewTweets(tweets: ReturnType<typeof parseBookmarksJson>) {
  if (tweets.length === 0) return 0;
  const existing = await db.saves.bulkGet(tweets.map((tweet) => tweet.id));
  let newCount = 0;
  const batch = tweets.map((tweet, index) => {
    if (!existing[index]) newCount++;
    return { ...tweet, savedAt: Date.now() };
  });
  await db.saves.bulkPut(batch);
  return newCount;
}

async function handleRequest(
  message: BackgroundRequest,
  sender?: { tab?: { id?: number } },
): Promise<unknown> {
  switch (message.kind) {
    case "get-overview":
      return getOverview();

    case "get-settings":
      return getSettings();

    case "save-settings":
      return saveSettings(message.patch);

    case "get-sync-status":
      return getSyncStatus();

    case "start-sync": {
      lastClearAt = 0;
      await browser.storage.local.remove("echomarkClearAt");
      const count = await db.saves.count();
      if (count === 0) {
        await setStoredValue("echomarkIgnitionAt", Date.now());
      } else {
        await browser.storage.local.remove("echomarkIgnitionAt");
      }
      await browser.storage.local.remove("echomarkLastFullSync");
      const tabs = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });
      const tab = tabs[0];
      const onX =
        Boolean(tab?.url?.includes("x.com")) ||
        Boolean(tab?.url?.includes("twitter.com"));
      if (onX && tab?.id !== undefined) {
        await browser.tabs.update(tab.id, {
          url: "https://x.com/i/bookmarks",
        });
      } else {
        await browser.tabs.create({ url: "https://x.com/i/bookmarks" });
      }
      return { ok: true };
    }

    case "mark-topic-opened": {
      await markTopicOpened(message.topic, message.kindOf);
      return { ok: true };
    }

    case "open-url": {
      if (
        !/^https:\/\/((x|twitter)\.com\/|echomark\.harshita\.xyz(\/|$))/i.test(
          message.url,
        )
      ) {
        return { ok: false };
      }
      const tabId = sender?.tab?.id;
      if (tabId !== undefined) {
        await browser.tabs.update(tabId, { url: message.url });
      } else {
        await browser.tabs.create({ url: message.url });
      }
      return { ok: true };
    }

    case "clear-library": {
      lastClearAt = Date.now();
      await db.saves.clear();
      await browser.storage.local.remove([
        "echomarkLastSync",
        "echomarkSyncLive",
        "echomarkLastToastAt",
        "echomarkQuiet",
        "echomarkIgnitionAt",
        "echomarkMissed",
        "echomarkInbox",
      ]);
      await browser.storage.local.set({
        echomarkClearAt: lastClearAt,
        echomarkLastFullSync: lastClearAt,
      });
      return { ok: true };
    }

    case "get-topic-tweets": {
      const topics = await buildTopicsFor(2, 100);
      const topic = topics.find(
        (candidate) =>
          candidate.keyword === message.topic &&
          candidate.kind === message.kindOf,
      );
      if (!topic) return { tweets: [] };
      const records = (await db.saves.bulkGet(topic.tweetIds)).filter(
        (record) => record !== undefined,
      );
      records.sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
      return { tweets: records };
    }

    case "analyze-tweet": {
      const [settings, saves, concepts, conceptGroups, familyIndex] =
        await Promise.all([
          getSettings(),
          db.saves.toArray(),
          getStoredConcepts(),
          loadConceptGroups(),
          loadFamilies(),
        ]);
      const topics = buildTopicsFromSaves(saves, {
        minTweets: settings.minSavesForMatch,
        limit: 100,
        clusterSimilarityPercent: settings.clusterSimilarityPercent,
        conceptBucketPercent: settings.conceptBucketPercent,
        conceptMatchPercent: settings.conceptMatchPercent,
        concepts,
        conceptGroups,
      });
      const vectors = await embedTexts([message.text]);
      const savesById = new Map(saves.map((save) => [save.id, save]));
      const result = analyzeReading({
        text: message.text,
        handle: message.handle,
        currentVector: vectors[0] ?? null,
        topics,
        savesById,
        families: familyIndex.wordToFamily,
        familyWords: familyIndex.familyWords,
        meaningMatchPercent: settings.meaningMatchPercent,
        minSavesForMatch: settings.minSavesForMatch,
      });
      console.log(
        `[EchoMark] reading moment — road=${result.road}` +
          (result.matches.length
            ? ": " +
              result.matches
                .map(
                  (match) =>
                    `${match.kind === "author" ? "@" : ""}${match.keyword} ${match.strength}% (${match.count} saves)`,
                )
                .join(", ")
            : ""),
      );
      return { matches: result.matches, road: result.road };
    }

    case "bookmarks-response": {
      const storedClearAt = await getStoredValue("echomarkClearAt", 0);
      if (Date.now() - Math.max(lastClearAt, storedClearAt) < 5000) {
        return { stored: 0, total: await db.saves.count() };
      }
      const tweets = parseBookmarksJson(message.body);
      const stored = await saveNewTweets(tweets);
      await setStoredValue("echomarkLastSync", Date.now());
      if (stored > 0) embedBackfill();
      return { stored, total: await db.saves.count() };
    }

    case "sync-heartbeat":
      await setStoredValue("echomarkSyncLive", {
        running: Boolean(message.running),
        count: message.count ?? 0,
        at: Date.now(),
      });
      return true;

    case "toast-request": {
      const settings = await getSettings();
      if (!settings.remindersEnabled) {
        return { allowed: false, reason: "reminders-off" };
      }
      const key = `${message.kindOf}:${message.topic}`;
      const saved = await browser.storage.local.get([
        QUIET_KEY,
        LAST_TOAST_KEY,
      ]);
      const quiet = (saved[QUIET_KEY] as Record<string, number>) ?? {};
      const now = Date.now();

      if ((quiet[key] ?? 0) > now) {
        return { allowed: false, reason: "sleeping" };
      }
      const lastToastAt = (saved[LAST_TOAST_KEY] as number) ?? 0;
      if (now - lastToastAt < settings.minGapBetweenToastsMinutes * 60_000) {
        return { allowed: false, reason: "gap" };
      }

      quiet[key] = now + settings.quietAfterIgnoreHours * 3_600_000;
      await browser.storage.local.set({
        [QUIET_KEY]: quiet,
        [LAST_TOAST_KEY]: now,
      });
      return { allowed: true };
    }

    default:
      return undefined;
  }
}

export function setupBackground(): void {
  browser.runtime.onInstalled.addListener(async () => {
    await ensureSettings();
    embedBackfill();
  });

  browser.runtime.onStartup.addListener(() => {
    embedBackfill();
  });

  browser.runtime.onMessage.addListener(
    (message: BackgroundRequest, sender, sendResponse) => {
      if (!message || typeof message !== "object" || !("kind" in message)) {
        return false;
      }
      if ((message as { kind?: string }).kind === "embed-offscreen") return false;
      handleRequest(message, sender)
        .then(sendResponse)
        .catch((error) => {
          console.log("[EchoMark] request failed:", error?.message ?? error);
          sendResponse(undefined);
        });
      return true;
    },
  );
}
