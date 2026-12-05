// ─────────────────────────────────────────────────────────────
// The background brain (service worker) — quiet coordinator.
//
// Milestone 6 — THE WATERFALL. When the Watcher reports "the user
// is reading a post", matching runs in strict priority order:
//
//   ROAD 3 · MEANING (the AI)   — top priority, takes override
//   ROAD 2 · FAMILY (dictionary) — only if road 3 stays silent
//   ROAD 1 · LITERAL (exact word) — the last-resort floor
//
// If the AI is unavailable (still loading, weak machine), the
// waterfall slides down gracefully — the toast never goes mute.
// ─────────────────────────────────────────────────────────────

import { SETTINGS } from "../settings";
import { db } from "../library/db";
import { parseBookmarksJson, SavedTweet } from "../library/parse";
import { buildTopics, extractWords } from "../library/topics";
import { averageVector, cosineSimilarity } from "../library/vector";
// (averageVector is kept for the Brain's clustering; the matcher
// below compares against the closest SINGLE save — like a human)

type Match = {
  keyword: string;
  kind: string;
  strength: number;
  count: number;
  road: "meaning" | "family" | "literal";
};

chrome.runtime.onInstalled.addListener((details) => {
  const reason = details.reason; // "install" or "update"
  const version = chrome.runtime.getManifest().version;
  console.log(`[EchoMark] ${reason === "install" ? "Installed" : "Updated"}! v${version}`);

  // save the tuning panel so every part of EchoMark can read it
  chrome.storage.local.set({ echomarkSettings: SETTINGS }, () => {
    console.log("[EchoMark] Default settings saved:", SETTINGS);
  });

  // wake the AI and give existing saves their meaning coordinates
  embedBackfill();
});

// also wake the AI on browser start (self-healing: any saves that
// never got coordinates get them now)
chrome.runtime.onStartup.addListener(() => {
  embedBackfill();
});

// ═════════════════════════════════════════════════════════════
// THE AI ROOM BRIDGE — talk to the offscreen page that holds the
// meaning model (MiniLM). If it fails, we fail gracefully.
// ═════════════════════════════════════════════════════════════

let embedBroken = false; // one failure per SW life = roads 2/1 carry on
let embedRequestSeq = 0;

async function ensureOffscreen(): Promise<boolean> {
  try {
    if (await (chrome.offscreen as any).hasDocument()) return true;
    await (chrome.offscreen as any).createDocument({
      url: "offscreen/offscreen.html",
      reasons: ["DOM_PARSER" as any],
      justification: "EchoMark computes meaning vectors locally for private topic matching",
    });
    return true;
  } catch (err: any) {
    // "Only a single offscreenDocument..." means one exists already — fine
    if (String(err?.message ?? err).includes("single offscreen")) return true;
    console.log("[EchoMark] offscreen setup failed:", err?.message ?? err);
    return false;
  }
}

function embedTexts(texts: string[], timeoutMs = 6000): Promise<(number[] | null)[]> {
  return new Promise(async (resolve) => {
    if (embedBroken || texts.length === 0) {
      resolve(texts.map(() => null));
      return;
    }

    const ok = await ensureOffscreen();
    if (!ok) {
      embedBroken = true;
      resolve(texts.map(() => null));
      return;
    }

    const reqId = ++embedRequestSeq;

    // if the AI room never answers, don't hang the waterfall
    const timer = setTimeout(() => {
      embedBroken = true;
      console.log("[EchoMark] ⏱ AI room timed out — roads 2/1 take over");
      resolve(texts.map(() => null));
    }, timeoutMs);

    try {
      chrome.runtime.sendMessage({ kind: "embed-offscreen", texts, reqId }, (reply: any) => {
        clearTimeout(timer);
        if (chrome.runtime.lastError || !reply || !reply.vectors) {
          if (reply?.error) {
            embedBroken = true;
            console.log("[EchoMark] AI room error — roads 2/1 take over:", reply.error);
          }
          resolve(texts.map(() => null));
          return;
        }
        resolve(reply.vectors as (number[] | null)[]);
      });
    } catch {
      clearTimeout(timer);
      embedBroken = true;
      resolve(texts.map(() => null));
    }
  });
}

// ═════════════════════════════════════════════════════════════
// THE INDEXER — give every save its meaning coordinate (once).
// Runs in the background whenever new saves appear. Small, local,
// and self-healing across browser restarts.
// ═════════════════════════════════════════════════════════════

let backfillRunning = false;

async function embedBackfill(): Promise<void> {
  if (backfillRunning || embedBroken) return;
  backfillRunning = true;
  try {
    for (let round = 0; round < 20; round++) {
      const all = await db.saves.toArray();
      const unembedded = all.filter((t) => !t.embedding).slice(0, 48);
      if (unembedded.length === 0) break; // everything has its coordinates

      const vectors = await embedTexts(unembedded.map((t) => t.text));
      let stored = 0;
      for (let i = 0; i < unembedded.length; i++) {
        const vector = vectors[i];
        if (!vector) continue;
        await db.saves.update(unembedded[i].id, { embedding: vector });
        stored++;
      }
      console.log(`[EchoMark] 🧠 indexed ${stored} saves with meaning coordinates`);

      if (stored === 0) break; // something failed — stop, self-heal later
    }

    // with saves indexed, make sure the concept catalog is
    // embedded too (once — it's cached in storage forever after)
    await ensureConceptEmbeddings();
  } finally {
    backfillRunning = false;
  }
}

// ═════════════════════════════════════════════════════════════
// THE CONCEPT CATALOG — embed each REAL topic name once, so
// clusters of saves can later be named by their nearest concept.
// ═════════════════════════════════════════════════════════════

async function ensureConceptEmbeddings(): Promise<void> {
  try {
    const saved: any = await chrome.storage.local.get(["echomarkConcepts"]);
    if (saved.echomarkConcepts?.length) return; // already mapped

    const url = chrome.runtime.getURL("concepts.json");
    const json: { concepts: string[] } = await (await fetch(url)).json();
    const vectors = await embedTexts(json.concepts);

    const concepts = json.concepts
      .map((name, i) => ({ name, embedding: vectors[i] }))
      .filter((c) => c.embedding);

    if (concepts.length > 0) {
      await chrome.storage.local.set({ echomarkConcepts: concepts });
      console.log(`[EchoMark] 🧠 concept map ready (${concepts.length} real topic names)`);
    }
  } catch {
    /* concepts are a luxury — the fallback names will do */
  }
}

// ═════════════════════════════════════════════════════════════
// THE FAMILY DICTIONARY (Road 2) — loaded once, user-editable.
// ═════════════════════════════════════════════════════════════

let familiesCache: { wordToFamily: Map<string, string> } | null = null;

async function loadFamilies(): Promise<{ wordToFamily: Map<string, string> }> {
  if (familiesCache) return familiesCache;
  const map = new Map<string, string>();
  try {
    const url = chrome.runtime.getURL("families.json");
    const json: Record<string, string[]> = await (await fetch(url)).json();
    for (const family of Object.keys(json)) {
      for (const word of json[family]) map.set(word.toLowerCase(), family);
    }
  } catch {
    console.log("[EchoMark] families.json missing — road 2 off");
  }
  familiesCache = { wordToFamily: map };
  return familiesCache;
}

// ═════════════════════════════════════════════════════════════
// THE POST OFFICE — every part of EchoMark talks through here
// ═════════════════════════════════════════════════════════════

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
      const saved: any = await chrome.storage.local.get(["echomarkLastSync"]);
      sendResponse({ count, lastSyncAt: saved.echomarkLastSync ?? null });
    })();
    return true;
  }

  // "what are my topics?" (the popup asks this)
  if (message === "get-topics") {
    (async () => {
      const topics = await buildTopics(); // friendly defaults
      sendResponse(topics);
    })();
    return true;
  }

  // ── THE WATERFALL — "what is the user reading right now?" ──
  if (message?.kind === "analyze-tweet") {
    (async () => {
      const text: string = message.text ?? "";
      const handle: string = (message.handle ?? "").toLowerCase();
      const tweetWords = new Set(extractWords(text));

      // only SERIOUS topics qualify (small piles welcome now)
      const topics = await buildTopics(SETTINGS.minSavesForMatch, 100);

      let matches: Match[] = [];
      let road: "meaning" | "family" | "literal" | "none" = "none";

      // ── ROAD 3 · MEANING v2 (the AI — top priority, takes override) ──
      // Think like a human: "does this post remind me of ANY ONE of
      // my saves?" Compare against the CLOSEST single save in each
      // pile — not a diluted average. Shared words add a bonus.
      const vectors = await embedTexts([text]);
      const currentVector = vectors[0];
      const trials: { name: string; strength: number }[] = [];

      if (currentVector) {
        for (const topic of topics) {
          if (topic.kind !== "meaning") continue; // authors match by handle later
          const members = (await db.saves.bulkGet(topic.tweetIds)).filter(
            (m) => m && m.embedding
          );
          if (members.length < SETTINGS.minSavesForMatch) continue;

          // how close is the CLOSEST single save?
          let closestSim = 0;
          for (const member of members) {
            const embedding = member?.embedding;
            if (!embedding) continue;
            const sim = cosineSimilarity(currentVector, embedding);
            if (sim > closestSim) closestSim = sim;
          }

          // hybrid bonus: each word shared with the pile's vocabulary
          let overlap = 0;
          for (const word of tweetWords) {
            if (topic.keywords.includes(word)) overlap++;
          }

          const strength = Math.min(100, Math.round(closestSim * 100) + overlap * 3);
          trials.push({ name: topic.keyword, strength });

          if (strength >= SETTINGS.meaningMatchPercent) {
            matches.push({
              keyword: topic.keyword,
              kind: topic.kind,
              strength,
              count: topic.count,
              road: "meaning",
            });
          }
        }
        matches.sort((a, b) => b.strength - a.strength);
        matches = matches.slice(0, 3);
        if (matches.length > 0) road = "meaning";
      }

      // ── ROAD 2 · FAMILY (the editable dictionary — middle) ──
      if (matches.length === 0) {
        const families = await loadFamilies();
        const hitFamilies = new Set<string>();
        for (const word of tweetWords) {
          const family = families.wordToFamily.get(word);
          if (family) hitFamilies.add(family);
        }
        if (hitFamilies.size > 0) {
          for (const topic of topics) {
            if (topic.kind !== "meaning") continue;
            // does the pile share a family with the post's words?
            const sharesFamily = topic.keywords.some((word) =>
              hitFamilies.has(families.wordToFamily.get(word) ?? "")
            );
            if (sharesFamily) {
              matches.push({
                keyword: topic.keyword,
                kind: topic.kind,
                strength: 75,
                count: topic.count,
                road: "family",
              });
            }
          }
          matches.sort((a, b) => b.count - a.count);
          matches = matches.slice(0, 2);
          if (matches.length > 0) road = "family";
        }
      }

      // ── ROAD 1 · LITERAL (the floor — last resort, never first) ──
      if (matches.length === 0) {
        for (const topic of topics) {
          // an author you save a lot
          if (topic.kind === "author" && handle && handle === topic.keyword) {
            matches.push({
              keyword: topic.keyword,
              kind: topic.kind,
              strength: 60,
              count: topic.count,
              road: "literal",
            });
          }
          // the post literally names one of the pile's own words
          if (topic.kind === "meaning" && topic.keywords.some((word) => tweetWords.has(word))) {
            matches.push({
              keyword: topic.keyword,
              kind: topic.kind,
              strength: 100,
              count: topic.count,
              road: "literal",
            });
          }
        }
        matches.sort((a, b) => b.strength - a.strength);
        matches = matches.slice(0, 2);
        if (matches.length > 0) road = "literal";
      }

      // glass box: when nothing matched, SHOW the top candidates and
      // their scores — so tuning is done with eyes, not guesses
      if (matches.length === 0 && trials.length > 0) {
        const top = [...trials]
          .sort((a, b) => b.strength - a.strength)
          .slice(0, 3)
          .map((t) => `${t.name} ${t.strength}%`)
          .join(", ");
        console.log(
          `[EchoMark] 🧪 no match — closest were: ${top} (needs ${SETTINGS.meaningMatchPercent}%)`
        );
      }

      console.log(
        `[EchoMark] 👓 reading moment — road=${road}` +
          (matches.length
            ? ": " +
              matches
                .map(
                  (m) =>
                    `${m.kind === "author" ? "@" : ""}${m.keyword} ${m.strength}% (${m.count} saves)`
                )
                .join(", ")
            : "")
      );

      sendResponse({ matches, road });
    })();
    return true;
  }

  // ── THE TOAST GATES ────────────────────────────────────────────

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
      // (if the user clicks, "toast-clicked" extends it to 7 days)
      quiet[key] = now + SETTINGS.quietAfterIgnoreHours * 3_600_000;
      await chrome.storage.local.set({ echomarkQuiet: quiet, echomarkLastToastAt: now });
      console.log(
        `[EchoMark] 🔔 toast approved: ${key} (sleeps ${SETTINGS.quietAfterIgnoreHours}h unless clicked)`
      );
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
      console.log(
        `[EchoMark] 🔔 topic ${key} was VISITED — sleeping ${SETTINGS.quietAfterClickDays} days`
      );
      sendResponse(true);
    })();
    return true;
  }

  // the saves page asks: "show me this topic's posts"
  if (message?.kind === "get-topic-tweets") {
    (async () => {
      const topics = await buildTopics(SETTINGS.minSavesForMatch, 100);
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
      console.log(
        `[EchoMark] saves page: ${records.length} posts for ${message.kindOf}:${message.topic}`
      );
      sendResponse({ tweets: records });
    })();
    return true;
  }

  // the sync heartbeat (live status for the popup's pulse line)
  if (message?.kind === "sync-heartbeat") {
    chrome.storage.local.set({
      echomarkSyncLive: { running: !!message.running, count: message.count ?? 0, at: Date.now() },
    });
    sendResponse(true);
    return false;
  }

  // "is a sync running right now?" (the popup asks every second)
  if (message === "get-sync-status") {
    (async () => {
      const saved: any = await chrome.storage.local.get(["echomarkSyncLive"]);
      const live = saved.echomarkSyncLive ?? { running: false, count: 0, at: 0 };
      // safety: a heartbeat older than 90 seconds can't still be alive
      const running = live.running && Date.now() - live.at < 90_000;
      sendResponse({ running, count: running ? live.count : 0 });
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

      // new saves? give them their meaning coordinates quietly
      if (stored > 0) embedBackfill();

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

// ── a shape describer: when the parser finds 0 tweets, we log a ──
// ── compact description of what X ACTUALLY sent ──────────────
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
