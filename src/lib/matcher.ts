import type { Match, Road, SaveRecord, Topic } from "./types";
import { cosineSimilarity } from "./vector";
import { extractWords } from "./topics";

export type AnalyzeInput = {
  text: string;
  handle: string;
  currentVector: number[] | null;
  topics: Topic[];
  savesById: Map<string, SaveRecord>;
  families: Map<string, string>;
  meaningMatchPercent: number;
  minSavesForMatch: number;
};

export type AnalyzeResult = {
  matches: Match[];
  road: Road;
  trials: { name: string; strength: number }[];
};

export function analyzeReading(input: AnalyzeInput): AnalyzeResult {
  const text = input.text ?? "";
  const handle = (input.handle ?? "").toLowerCase();
  const tweetWords = new Set(extractWords(text));
  const topics = input.topics;

  let matches: Match[] = [];
  let road: Road = "none";
  const trials: { name: string; strength: number }[] = [];

  if (input.currentVector) {
    for (const topic of topics) {
      if (topic.kind !== "meaning") continue;
      const members = topic.tweetIds
        .map((id) => input.savesById.get(id))
        .filter((member): member is SaveRecord => Boolean(member?.embedding));
      if (members.length < input.minSavesForMatch) continue;

      let closestSim = 0;
      for (const member of members) {
        const embedding = member.embedding;
        if (!embedding) continue;
        const sim = cosineSimilarity(input.currentVector, embedding);
        if (sim > closestSim) closestSim = sim;
      }

      let overlap = 0;
      for (const word of tweetWords) {
        if (topic.keywords.includes(word)) overlap++;
      }

      const strength = Math.min(
        100,
        Math.round(closestSim * 100) + overlap * 3,
      );
      trials.push({ name: topic.keyword, strength });

      if (strength >= input.meaningMatchPercent) {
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

  if (matches.length === 0) {
    const hitFamilies = new Set<string>();
    for (const word of tweetWords) {
      const family = input.families.get(word);
      if (family) hitFamilies.add(family);
    }
    if (hitFamilies.size > 0) {
      for (const topic of topics) {
        if (topic.kind !== "meaning") continue;
        const sharesFamily = topic.keywords.some((word) => {
          const family = input.families.get(word);
          return family ? hitFamilies.has(family) : false;
        });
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

  if (matches.length === 0) {
    for (const topic of topics) {
      if (topic.kind === "author" && handle && handle === topic.keyword) {
        matches.push({
          keyword: topic.keyword,
          kind: topic.kind,
          strength: 60,
          count: topic.count,
          road: "literal",
        });
      }
      if (
        topic.kind === "meaning" &&
        topic.keywords.some((word) => tweetWords.has(word))
      ) {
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

  return { matches, road, trials };
}
