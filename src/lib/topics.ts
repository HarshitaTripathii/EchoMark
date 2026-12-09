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
  conceptBucketPercent: number;
  conceptMatchPercent: number;
  concepts: Concept[];
  conceptGroups?: Record<string, string>;
};

/** How much of the score comes from meaning; the rest comes from shared words. */
const MEANING_WEIGHT = 0.85;
/** A strong meaning match may join a cluster without sharing a word. */
const NO_WORD_MARGIN = 0.1;
/** Only move a save when the better cluster is clearly better. */
const REASSIGN_MARGIN = 0.02;
/** Above this many seed clusters, compare only clusters that share a word. */
const ALL_PAIRS_LIMIT = 220;
const MAX_MERGE_ROUNDS = 8;
/** A specific concept names its bucket only when it clearly dominates. */
const DOMINANT_CONCEPT_SHARE = 0.8;
/** The winning broad group must beat the next group by this much. */
const CONCEPT_MARGIN = 0.006;

type Cluster = {
  ids: string[];
  sum: number[];
  words: Map<string, number>;
};

type Item = {
  save: SaveRecord;
  vector: number[];
  words: Set<string>;
};

type MatchScore = {
  combined: number;
  passes: boolean;
};

function rankedWords(cluster: Cluster, limit: number): string[] {
  return [...cluster.words.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word]) => word);
}

function sharedWordCount(words: Set<string>, cluster: Cluster): number {
  let shared = 0;
  for (const word of words) {
    if (cluster.words.has(word)) shared++;
  }
  return shared;
}

function wordScore(
  shared: number,
  itemWords: number,
  clusterWords: number,
): number {
  const smaller = Math.min(itemWords, clusterWords);
  if (smaller === 0) return 0;
  return Math.min(1, shared / Math.min(4, smaller));
}

function centerOf(cluster: Cluster): number[] {
  const size = cluster.ids.length || 1;
  return cluster.sum.map((value) => value / size);
}

function scoreItem(
  item: Item,
  cluster: Cluster,
  threshold: number,
): MatchScore {
  const similarity = cosineSimilarity(item.vector, centerOf(cluster));
  const shared = sharedWordCount(item.words, cluster);
  const words = wordScore(shared, item.words.size, cluster.words.size);
  const combined = similarity * MEANING_WEIGHT + words * (1 - MEANING_WEIGHT);
  const passes =
    similarity >= threshold &&
    (shared > 0 || similarity >= threshold + NO_WORD_MARGIN);
  return { combined, passes };
}

function scoreClusters(
  a: Cluster,
  b: Cluster,
  threshold: number,
): MatchScore {
  const similarity = cosineSimilarity(centerOf(a), centerOf(b));
  let shared = 0;
  for (const word of a.words.keys()) {
    if (b.words.has(word)) shared++;
  }
  const words = wordScore(shared, a.words.size, b.words.size);
  const combined = similarity * MEANING_WEIGHT + words * (1 - MEANING_WEIGHT);
  const passes =
    similarity >= threshold &&
    (shared > 0 || similarity >= threshold + NO_WORD_MARGIN);
  return { combined, passes };
}

function newCluster(item: Item): Cluster {
  return {
    ids: [item.save.id],
    sum: item.vector.slice(),
    words: new Map([...item.words].map((word) => [word, 1])),
  };
}

function addItem(cluster: Cluster, item: Item): void {
  cluster.ids.push(item.save.id);
  for (let i = 0; i < item.vector.length; i++) {
    cluster.sum[i] = (cluster.sum[i] ?? 0) + (item.vector[i] ?? 0);
  }
  for (const word of item.words) {
    cluster.words.set(word, (cluster.words.get(word) ?? 0) + 1);
  }
}

function removeItem(cluster: Cluster, item: Item): void {
  cluster.ids = cluster.ids.filter((id) => id !== item.save.id);
  for (let i = 0; i < item.vector.length; i++) {
    cluster.sum[i] = (cluster.sum[i] ?? 0) - (item.vector[i] ?? 0);
  }
  for (const word of item.words) {
    const count = (cluster.words.get(word) ?? 0) - 1;
    if (count <= 0) cluster.words.delete(word);
    else cluster.words.set(word, count);
  }
}

function mergeInto(target: Cluster, source: Cluster): void {
  target.ids.push(...source.ids);
  for (let i = 0; i < source.sum.length; i++) {
    target.sum[i] = (target.sum[i] ?? 0) + (source.sum[i] ?? 0);
  }
  for (const [word, count] of source.words) {
    target.words.set(word, (target.words.get(word) ?? 0) + count);
  }
}

function seedClusters(items: Item[], threshold: number): Cluster[] {
  const clusters: Cluster[] = [];
  for (const item of items) {
    let best: Cluster | null = null;
    let bestScore = -1;
    for (const cluster of clusters) {
      const score = scoreItem(item, cluster, threshold);
      if (score.passes && score.combined > bestScore) {
        best = cluster;
        bestScore = score.combined;
      }
    }
    if (best) addItem(best, item);
    else clusters.push(newCluster(item));
  }
  return clusters;
}

function candidatePairs(clusters: Cluster[]): Array<[number, number]> {
  if (clusters.length <= ALL_PAIRS_LIMIT) {
    const pairs: Array<[number, number]> = [];
    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) pairs.push([i, j]);
    }
    return pairs;
  }

  const byWord = new Map<string, number[]>();
  const seen = new Set<string>();
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < clusters.length; i++) {
    for (const word of rankedWords(clusters[i]!, 12)) {
      const previous = byWord.get(word);
      if (previous) {
        for (const j of previous) {
          const key = `${j}:${i}`;
          if (seen.has(key)) continue;
          seen.add(key);
          pairs.push([j, i]);
        }
        previous.push(i);
      } else {
        byWord.set(word, [i]);
      }
    }
  }
  return pairs;
}

function mergeClusters(clusters: Cluster[], threshold: number): Cluster[] {
  let current = clusters;
  for (let round = 0; round < MAX_MERGE_ROUNDS; round++) {
    if (current.length < 2) break;

    const scored: { first: number; second: number; score: number }[] = [];
    for (const [first, second] of candidatePairs(current)) {
      const a = current[first];
      const b = current[second];
      if (!a || !b) continue;
      const score = scoreClusters(a, b, threshold);
      if (score.passes && score.combined >= threshold) {
        scored.push({ first, second, score: score.combined });
      }
    }
    if (scored.length === 0) break;

    scored.sort((a, b) => b.score - a.score);
    const alive: (Cluster | null)[] = current.slice();
    const used = new Set<number>();
    let merged = false;
    for (const pair of scored) {
      if (used.has(pair.first) || used.has(pair.second)) continue;
      const target = alive[pair.first];
      const source = alive[pair.second];
      if (!target || !source) continue;
      mergeInto(target, source);
      alive[pair.second] = null;
      used.add(pair.first);
      used.add(pair.second);
      merged = true;
    }
    if (!merged) break;

    current = alive.filter((cluster): cluster is Cluster => Boolean(cluster));
  }
  return current;
}

function reassignItems(
  items: Item[],
  clusters: Cluster[],
  threshold: number,
): Cluster[] {
  for (let round = 0; round < 2; round++) {
    const owner = new Map<string, Cluster>();
    for (const cluster of clusters) {
      for (const id of cluster.ids) owner.set(id, cluster);
    }

    let moved = false;
    for (const item of items) {
      const current = owner.get(item.save.id);
      if (!current) continue;

      let best = current;
      let bestScore = scoreItem(item, current, threshold).combined;
      for (const cluster of clusters) {
        if (cluster === current) continue;
        const score = scoreItem(item, cluster, threshold);
        if (score.passes && score.combined > bestScore + REASSIGN_MARGIN) {
          best = cluster;
          bestScore = score.combined;
        }
      }

      if (best !== current) {
        removeItem(current, item);
        addItem(best, item);
        owner.set(item.save.id, best);
        moved = true;
      }
    }

    clusters = clusters.filter((cluster) => cluster.ids.length > 0);
    if (!moved) break;
  }
  return clusters;
}

type ConceptMatch = {
  name: string;
  group: string;
  similarity: number;
  margin: number;
};

function conceptMatch(
  vector: number[],
  concepts: Concept[],
  groups?: Record<string, string>,
): ConceptMatch {
  const bestByGroup = new Map<
    string,
    { name: string; similarity: number }
  >();
  for (const concept of concepts) {
    if (concept.embedding.length !== vector.length) continue;
    const similarity = cosineSimilarity(vector, concept.embedding);
    const group = groups?.[concept.name] ?? concept.name;
    const current = bestByGroup.get(group);
    if (!current || similarity > current.similarity) {
      bestByGroup.set(group, { name: concept.name, similarity });
    }
  }

  let best: { name: string; group: string; similarity: number } | null = null;
  let second = 0;
  for (const [group, candidate] of bestByGroup) {
    if (!best || candidate.similarity > best.similarity) {
      if (best) second = Math.max(second, best.similarity);
      best = { name: candidate.name, group, similarity: candidate.similarity };
    } else {
      second = Math.max(second, candidate.similarity);
    }
  }

  return {
    name: best?.name ?? "",
    group: best?.group ?? "",
    similarity: best?.similarity ?? 0,
    margin: (best?.similarity ?? 0) - second,
  };
}

function clusterName(
  cluster: Cluster,
  center: number[],
  options: TopicOptions,
): string {
  const concept = conceptMatch(
    center,
    options.concepts,
    options.conceptGroups,
  );
  if (
    concept.name &&
    concept.similarity >= options.conceptMatchPercent / 100 &&
    concept.margin >= CONCEPT_MARGIN
  ) {
    return concept.name;
  }

  const ranked = rankedWords(cluster, 12);
  const top = cluster.words.get(ranked[0] ?? "") ?? 0;
  if (top < 2) return "Other";
  return ranked.slice(0, 2).join(" · ");
}

function topicOf(
  name: string,
  items: Item[],
  keywords: string[],
): Topic {
  return {
    keyword: name,
    kind: "meaning",
    count: items.length,
    tweetIds: items.map((item) => item.save.id),
    keywords,
  };
}

function topKeywordsOf(items: Item[]): string[] {
  if (items.length === 0) return [];
  const words = new Map<string, number>();
  for (const item of items) {
    for (const word of item.words) {
      words.set(word, (words.get(word) ?? 0) + 1);
    }
  }
  return rankedWords({ ids: [], sum: [], words }, 12);
}

function addSemanticTopics(
  items: Item[],
  options: TopicOptions,
  named: Map<string, Topic>,
  threshold: number,
): void {
  if (items.length === 0) return;

  let clusters = seedClusters(items, threshold);
  clusters = mergeClusters(clusters, threshold);
  clusters = reassignItems(items, clusters, threshold);
  clusters = mergeClusters(clusters, threshold);

  const byId = new Map(items.map((item) => [item.save.id, item]));
  for (const cluster of clusters) {
    if (cluster.ids.length < options.minTweets) continue;
    const members = cluster.ids
      .map((id) => byId.get(id))
      .filter((item): item is Item => Boolean(item));
    if (members.length < options.minTweets) continue;

    const displayName = clusterName(cluster, centerOf(cluster), options);
    const existing = named.get(displayName);
    if (existing) {
      existing.count += members.length;
      existing.tweetIds.push(...members.map((item) => item.save.id));
      existing.keywords = [
        ...new Set([...existing.keywords, ...rankedWords(cluster, 12)]),
      ];
    } else {
      named.set(
        displayName,
        topicOf(displayName, members, rankedWords(cluster, 12)),
      );
    }
  }
}

function addConceptTopics(
  items: Item[],
  options: TopicOptions,
  named: Map<string, Topic>,
): Item[] {
  const bucketThreshold = options.conceptBucketPercent / 100;
  const buckets = new Map<
    string,
    { items: Item[]; concepts: Map<string, number> }
  >();
  const leftovers: Item[] = [];

  for (const item of items) {
    const nearest = conceptMatch(
      item.vector,
      options.concepts,
      options.conceptGroups,
    );
    if (
      !nearest.name ||
      nearest.similarity < bucketThreshold ||
      nearest.margin < CONCEPT_MARGIN
    ) {
      leftovers.push(item);
      continue;
    }
    const group = nearest.group;
    const bucket = buckets.get(group) ?? {
      items: [],
      concepts: new Map<string, number>(),
    };
    bucket.items.push(item);
    bucket.concepts.set(
      nearest.name,
      (bucket.concepts.get(nearest.name) ?? 0) + 1,
    );
    buckets.set(group, bucket);
  }

  for (const [group, bucket] of buckets) {
    if (bucket.items.length < options.minTweets) {
      leftovers.push(...bucket.items);
      continue;
    }

    const rankedConcepts = [...bucket.concepts.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    );
    const dominant = rankedConcepts[0];
    const share = dominant ? dominant[1] / bucket.items.length : 0;
    const name =
      dominant && share >= DOMINANT_CONCEPT_SHARE ? dominant[0] : group;

    const keywords = topKeywordsOf(bucket.items);
    const existing = named.get(name);
    if (existing) {
      existing.count += bucket.items.length;
      existing.tweetIds.push(...bucket.items.map((item) => item.save.id));
      existing.keywords = [...new Set([...existing.keywords, ...keywords])];
    } else {
      named.set(name, topicOf(name, bucket.items, keywords));
    }
  }

  return leftovers;
}

export function buildTopicsFromSaves(
  saves: SaveRecord[],
  options: TopicOptions,
): Topic[] {
  const items: Item[] = [];
  for (const save of saves) {
    const vector = save.embedding;
    if (!vector) continue;
    items.push({
      save,
      vector,
      words: new Set(extractWords(save.text)),
    });
  }

  const named = new Map<string, Topic>();
  const leftovers = addConceptTopics(items, options, named);

  // Concept mapping handles broad, everyday topics. The semantic pass keeps
  // niche interests together when no catalog concept fits confidently.
  const fallbackThreshold = Math.min(
    options.clusterSimilarityPercent / 100,
    0.35,
  );
  addSemanticTopics(leftovers, options, named, fallbackThreshold);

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
    .sort((a, b) => {
      if (a.keyword === "Other") return 1;
      if (b.keyword === "Other") return -1;
      return b.count - a.count || a.keyword.localeCompare(b.keyword);
    })
    .slice(0, options.limit);
}
