// ─────────────────────────────────────────────────────────────
// THE BRAIN v2 — meaning clusters with REAL names.
//
// The old brain made topics out of single repeating words
// ("latency ×5") — honest, but soulless. The new brain:
//
//   1. CLUSTER: saves with close meaning-coordinates form a pile
//      (the "latency" saves join the "load balancer" saves)
//   2. NAME: each pile is compared to a catalog of REAL concepts
//      (public/concepts.json — editable!) and takes the name of
//      its nearest concept — the pile becomes "System Design ×7"
//   3. FALLBACK: if no concept fits, the pile names itself with
//      its top two words — never one lonely junk word again
//
// Every number lives in src/settings.ts.
// ─────────────────────────────────────────────────────────────

import { db } from "./db";
import { SETTINGS } from "../settings";
import { averageVector, cosineSimilarity } from "./vector";

export type Topic = {
  keyword: string;    // the REAL name ("System Design") or @handle
  kind: "meaning" | "author";
  count: number;      // how many saves belong to it
  tweetIds: string[]; // which saves (used by the toast & saves page)
  keywords: string[]; // the cluster's top words (used by roads 1 & 2)
};

// ── the noise list (words that carry no topic) ─────────────────
const STOPWORDS = new Set([
  "the", "and", "that", "this", "with", "from", "for", "you", "your",
  "have", "has", "are", "was", "were", "not", "but", "all", "can",
  "will", "would", "should", "could", "they", "them", "their", "there",
  "what", "when", "which", "who", "why", "how", "into", "out", "over",
  "about", "after", "before", "just", "like", "than", "then", "also",
  "one", "two", "get", "got", "know", "need", "want", "see", "look",
  "make", "made", "even", "still", "more", "most", "some", "such",
  "its", "dont", "doesnt", "isnt", "arent", "cant",
  "ive", "youre", "youve", "lets", "thats", "im", "id", "youll",
  "rt", "amp", "via", "https", "http", "www", "com", "tco", "twitter",
  "tweet", "tweets", "thread", "post", "posts", "x",
  "best", "good", "great", "big", "new", "old", "lot", "way", "thing",
  "things", "people", "time", "day", "year", "today", "tomorrow",
  "yeah", "yes", "okay", "pls", "plz", "thank", "thanks", "everyone",
]);

// ── pull clean words from a tweet's text (shared with the Watcher:
//    same filter on both sides, so saves and readings speak alike)
export function extractWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#@]/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((word) =>
      word.length >= 3 &&
      !STOPWORDS.has(word) &&
      !/^\d+$/.test(word)
    );
}

// the cached concept catalog (embedded by the background on boot)
type Concept = { name: string; embedding: number[] };

async function getConcepts(): Promise<Concept[]> {
  try {
    const saved: any = await chrome.storage.local.get(["echomarkConcepts"]);
    return saved.echomarkConcepts ?? [];
  } catch {
    return [];
  }
}

// ── the main dish ──────────────────────────────────────────────
// minTweets and limit can be overridden: the popup wants small
// friendly topics, the toast gate wants only serious ones.
export async function buildTopics(
  minTweets: number = SETTINGS.topicMinTweetsForDisplay,
  limit: number = SETTINGS.topicsShownInPopup
): Promise<Topic[]> {
  const allSaves = await db.saves.toArray();

  // ═══ STEP 1: CLUSTER — saves with close meanings form a pile ═══
  type Cluster = { ids: string[]; sum: number[]; keywords: Map<string, number> };
  const clusters: Cluster[] = [];

  for (const save of allSaves) {
    const vector = save.embedding;
    if (!vector) continue; // not yet indexed by the AI — skip quietly

    // find the pile this save sits closest to
    let bestCluster: Cluster | null = null;
    let bestSim = 0;

    for (const cluster of clusters) {
      const center = averageVector([cluster.sum.map((v) => v / cluster.ids.length)]);
      const sim = cosineSimilarity(vector, center);
      if (sim > bestSim) {
        bestSim = sim;
        bestCluster = cluster;
      }
    }

    if (bestCluster && bestSim >= SETTINGS.clusterSimilarityPercent / 100) {
      // join the pile
      bestCluster.ids.push(save.id);
      for (let i = 0; i < vector.length; i++) bestCluster.sum[i] += vector[i];
      for (const word of new Set(extractWords(save.text))) {
        bestCluster.keywords.set(word, (bestCluster.keywords.get(word) ?? 0) + 1);
      }
    } else {
      // start a new pile
      clusters.push({
        ids: [save.id],
        sum: vector.slice(),
        keywords: new Map(
          [...new Set(extractWords(save.text))].map((w) => [w, 1])
        ),
      });
    }
  }

  // ═══ STEP 2: NAME — each pile earns a REAL concept's name ═══
  const concepts = await getConcepts();
  const named = new Map<string, Topic>(); // name → merged topic

  for (const cluster of clusters) {
    if (cluster.ids.length < minTweets) continue;

    const center = cluster.sum.map((v) => v / cluster.ids.length);
    // top 12 words — wide enough for the family/literal roads to
    // find real relatives, not just the loudest words
    const topKeywords = [...cluster.keywords.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([word]) => word)
      .slice(0, 12);

    // which catalog concept sits closest to this pile's meaning?
    let bestName = "";
    let bestSim = 0;
    for (const concept of concepts) {
      const sim = cosineSimilarity(center, concept.embedding);
      if (sim > bestSim) {
        bestSim = sim;
        bestName = concept.name;
      }
    }

    const displayName =
      bestSim >= SETTINGS.conceptMatchPercent / 100
        ? bestName
        : topKeywords.slice(0, 2).join(" · "); // honest fallback, never junk

    // two piles may earn the same concept name — merge them
    const existing = named.get(displayName);
    if (existing) {
      existing.count += cluster.ids.length;
      existing.tweetIds.push(...cluster.ids);
      existing.keywords = [...new Set([...existing.keywords, ...topKeywords])];
    } else {
      named.set(displayName, {
        keyword: displayName,
        kind: "meaning",
        count: cluster.ids.length,
        tweetIds: cluster.ids.slice(),
        keywords: topKeywords,
      });
    }
  }

  // ═══ authors you save a lot — still their own kind of topic ═══
  const authorMap = new Map<string, Set<string>>();
  for (const save of allSaves) {
    const handle = save.authorHandle.toLowerCase();
    if (handle && handle !== "unknown") {
      if (!authorMap.has(handle)) authorMap.set(handle, new Set());
      authorMap.get(handle)!.add(save.id);
    }
  }
  for (const [handle, ids] of authorMap) {
    if (ids.size >= minTweets) {
      named.set(`@${handle}`, {
        keyword: handle,
        kind: "author",
        count: ids.size,
        tweetIds: [...ids],
        keywords: [handle],
      });
    }
  }

  // biggest topics first, only the top few
  const topics = [...named.values()].sort((a, b) => b.count - a.count);
  return topics.slice(0, limit);
}
