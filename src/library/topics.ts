// ─────────────────────────────────────────────────────────────
// THE BRAIN — topic grouping for your Library.
//
// How it thinks (deliberately simple, zero AI, fully offline):
//   1. read every saved tweet, pull its words
//   2. throw away noise words ("the", "https", "just"...)
//   3. fold plurals together ("jobs" and "job" are one thing)
//   4. a word that appears in several saves = a TOPIC
//   5. an author you save repeatedly = a topic too
//
// Every number that controls this lives in src/settings.ts.
// ─────────────────────────────────────────────────────────────

import { db } from "./db";
import { SETTINGS } from "../settings";

export type Topic = {
  keyword: string;    // e.g. "aws"
  count: number;      // how many saves belong to it
  tweetIds: string[]; // which saves (used later by the toast)
  kind: "word" | "author";
};

// ── noise words ───────────────────────────────────────────────
// These carry no topic. Simple flat list — easy to grow later.
const STOPWORDS = new Set([
  // everyday english glue
  "the", "and", "that", "this", "with", "from", "for", "you", "your",
  "have", "has", "are", "was", "were", "not", "but", "all", "can",
  "will", "would", "should", "could", "they", "them", "their", "there",
  "what", "when", "which", "who", "why", "how", "into", "out", "over",
  "about", "after", "before", "just", "like", "than", "then", "also",
  "one", "two", "get", "got", "know", "need", "want", "see", "look",
  "make", "made", "even", "still", "more", "most", "some", "such",
  "its", "its", "it's", "dont", "doesnt", "isnt", "arent", "cant",
  "ive", "youre", "youve", "lets", "thats", "im", "id", "youll",
  // twitter / internet plumbing
  "rt", "amp", "via", "https", "http", "www", "com", "tco", "twitter",
  "tweet", "tweets", "thread", "post", "posts", "x",
  // opinion fog — feels like content, means nothing
  "best", "good", "great", "big", "new", "old", "lot", "way", "thing",
  "things", "people", "time", "day", "year", "today", "tomorrow",
  "yeah", "yes", "okay", "pls", "plz", "thank", "thanks", "everyone",
]);

// ── step 1 & 2: pull clean words from a tweet's text ───────────
// (shared: the Brain uses it to build topics, the Watcher uses it
//  to understand what you're reading right now — same filter,
//  so both sides speak the same language)
export function extractWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ") // kill links — they carry no topic
    .replace(/[#@]/g, " ")           // #aws and @aws both become "aws"
    .replace(/[^\p{L}\p{N}\s]/gu, " ") // keep only letters/digits/spaces
    .split(/\s+/)
    .filter((word) =>
      word.length >= 3 &&          // tiny words carry no topic
      !STOPWORDS.has(word) &&      // no noise
      !/^\d+$/.test(word)           // pure numbers are not topics
    );
}

// ── step 3: fold simple plurals into their stem ────────────────
// "jobs" counts together with "job". Careful with "glass"-type words.
function mergePlurals(map: Map<string, Set<string>>) {
  // work on a snapshot so we can safely edit the map mid-walk
  for (const [word, ids] of [...map.entries()]) {
    if (!word.endsWith("s") || word.endsWith("ss") || word.endsWith("us")) continue;
    const stem = word.slice(0, -1);
    const stemIds = map.get(stem);
    if (stemIds) {
      for (const id of ids) stemIds.add(id);
      map.delete(word);
    }
  }
}

// ── the main dish ──────────────────────────────────────────────
// minTweets and limit can be overridden: the popup wants small
// friendly topics, the toast gate wants only serious ones.
export async function buildTopics(
  minTweets: number = SETTINGS.topicMinTweetsForDisplay,
  limit: number = SETTINGS.topicsShownInPopup
): Promise<Topic[]> {
  const allTweets = await db.saves.toArray();

  // word → which tweets mention it; author → which tweets are theirs
  const wordMap = new Map<string, Set<string>>();
  const authorMap = new Map<string, Set<string>>();

  for (const tweet of allTweets) {
    // a Set of words so one tweet can't pump a word twice
    const words = new Set(extractWords(tweet.text));
    for (const word of words) {
      if (!wordMap.has(word)) wordMap.set(word, new Set());
      wordMap.get(word)!.add(tweet.id);
    }

    // saving the same author repeatedly is a signal too
    const handle = tweet.authorHandle.toLowerCase();
    if (handle && handle !== "unknown") {
      if (!authorMap.has(handle)) authorMap.set(handle, new Set());
      authorMap.get(handle)!.add(tweet.id);
    }
  }

  mergePlurals(wordMap);

  // a word/author becomes a TOPIC once enough saves mention it
  const topics: Topic[] = [];

  for (const [word, ids] of wordMap) {
    if (ids.size >= minTweets) {
      topics.push({ keyword: word, count: ids.size, tweetIds: [...ids], kind: "word" });
    }
  }
  for (const [handle, ids] of authorMap) {
    if (ids.size >= minTweets) {
      topics.push({ keyword: handle, count: ids.size, tweetIds: [...ids], kind: "author" });
    }
  }

  // biggest topics first, and only the top few
  topics.sort((a, b) => b.count - a.count);
  return topics.slice(0, limit);
}
