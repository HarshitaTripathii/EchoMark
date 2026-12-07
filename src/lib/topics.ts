import type { Concept, SaveRecord, Topic } from "./types";
import { cosineSimilarity } from "./vector";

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

export function extractWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#@]/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(
      (word) =>
        word.length >= 3 && !STOPWORDS.has(word) && !/^\d+$/.test(word),
    );
}

export type TopicOptions = {
  minTweets: number;
  limit: number;
  clusterSimilarityPercent: number;
  conceptMatchPercent: number;
  concepts: Concept[];
};

export function buildTopicsFromSaves(
  saves: SaveRecord[],
  options: TopicOptions,
): Topic[] {
  type Cluster = {
    ids: string[];
    sum: number[];
    keywords: Map<string, number>;
  };
  const clusters: Cluster[] = [];

  for (const save of saves) {
    const vector = save.embedding;
    if (!vector) continue;

    let bestCluster: Cluster | null = null;
    let bestSim = 0;

    for (const cluster of clusters) {
      const center = cluster.sum.map((value) => value / cluster.ids.length);
      const sim = cosineSimilarity(vector, center);
      if (sim > bestSim) {
        bestSim = sim;
        bestCluster = cluster;
      }
    }

    if (bestCluster && bestSim >= options.clusterSimilarityPercent / 100) {
      bestCluster.ids.push(save.id);
      for (let i = 0; i < vector.length; i++) {
        bestCluster.sum[i] = (bestCluster.sum[i] ?? 0) + (vector[i] ?? 0);
      }
      for (const word of new Set(extractWords(save.text))) {
        bestCluster.keywords.set(word, (bestCluster.keywords.get(word) ?? 0) + 1);
      }
    } else {
      clusters.push({
        ids: [save.id],
        sum: vector.slice(),
        keywords: new Map(
          [...new Set(extractWords(save.text))].map((word) => [word, 1]),
        ),
      });
    }
  }

  const named = new Map<string, Topic>();
  for (const cluster of clusters) {
    if (cluster.ids.length < options.minTweets) continue;

    const center = cluster.sum.map((value) => value / cluster.ids.length);
    const topKeywords = [...cluster.keywords.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([word]) => word)
      .slice(0, 12);

    let bestName = "";
    let bestSim = 0;
    for (const concept of options.concepts) {
      if (concept.embedding.length !== center.length) continue;
      const sim = cosineSimilarity(center, concept.embedding);
      if (sim > bestSim) {
        bestSim = sim;
        bestName = concept.name;
      }
    }

    const displayName =
      bestSim >= options.conceptMatchPercent / 100
        ? bestName
        : topKeywords.slice(0, 2).join(" · ");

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

  const authorMap = new Map<string, Set<string>>();
  for (const save of saves) {
    const handle = save.authorHandle.toLowerCase();
    if (handle && handle !== "unknown") {
      if (!authorMap.has(handle)) authorMap.set(handle, new Set());
      authorMap.get(handle)!.add(save.id);
    }
  }
  for (const [handle, ids] of authorMap) {
    if (ids.size >= options.minTweets) {
      named.set(`@${handle}`, {
        keyword: handle,
        kind: "author",
        count: ids.size,
        tweetIds: [...ids],
        keywords: [handle],
      });
    }
  }

  return [...named.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, options.limit);
}
