import type {
  Match,
  MatchAnchor,
  Road,
  SaveRecord,
  Topic,
} from "./types";
import { cosineSimilarity } from "./vector";
import { extractWords } from "./topics";

export type AnalyzeInput = {
  text: string;
  handle: string;
  currentVector: number[] | null;
  topics: Topic[];
  savesById: Map<string, SaveRecord>;
  families: Map<string, string>;
  familyWords: Map<string, string[]>;
  meaningMatchPercent: number;
  minSavesForMatch: number;
};

export type AnalyzeResult = {
  matches: Match[];
  road: Road;
  trials: { name: string; strength: number }[];
};

function anchorOf(member: SaveRecord): MatchAnchor {
  return {
    id: member.id,
    text: member.text,
    authorHandle: member.authorHandle,
    authorName: member.authorName,
    url: member.url,
  };
}

function latestMember(
  topic: Topic,
  savesById: Map<string, SaveRecord>,
): SaveRecord | undefined {
  let latest: SaveRecord | undefined;
  for (const id of topic.tweetIds) {
    const member = savesById.get(id);
    if (member && (!latest || member.savedAt > latest.savedAt)) latest = member;
  }
  return latest;
}

function topicTerms(
  topic: Topic,
  families: Map<string, string>,
  familyWords: Map<string, string[]>,
): Set<string> {
  const terms = new Set(topic.keywords);
  for (const token of extractWords(topic.keyword)) terms.add(token);

  for (const term of [...terms]) {
    const family = families.get(term);
    if (!family) continue;
    for (const word of familyWords.get(family) ?? []) terms.add(word);
  }
  return terms;
}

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
      if (topic.kind !== "meaning" || topic.keyword === "Other") continue;
      const members = topic.tweetIds
        .map((id) => input.savesById.get(id))
        .filter((member): member is SaveRecord => Boolean(member?.embedding));
      if (members.length < input.minSavesForMatch) continue;

      let closestSim = 0;
      let closestMember: SaveRecord | undefined;
      for (const member of members) {
        const embedding = member.embedding;
        if (!embedding) continue;
        const sim = cosineSimilarity(input.currentVector, embedding);
        if (sim > closestSim) {
          closestSim = sim;
          closestMember = member;
        }
      }

      const terms = topicTerms(topic, input.families, input.familyWords);
      let overlap = 0;
      for (const word of tweetWords) {
        if (terms.has(word)) overlap++;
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
          anchor: closestMember ? anchorOf(closestMember) : undefined,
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

    for (const topic of topics) {
      if (topic.kind !== "meaning" || topic.keyword === "Other") continue;
      const terms = topicTerms(topic, input.families, input.familyWords);
      const sharesFamily = [...terms].some((term) => {
        const family = input.families.get(term);
        return family ? hitFamilies.has(family) : false;
      });
      const sharesTerm = [...tweetWords].some((word) => terms.has(word));
      if (!sharesFamily && !sharesTerm) continue;

      const exact = topic.keywords.some((word) => tweetWords.has(word));
      const anchor = latestMember(topic, input.savesById);
      matches.push({
        keyword: topic.keyword,
        kind: topic.kind,
        strength: exact ? 100 : 75,
        count: topic.count,
        road: exact ? "literal" : "family",
        anchor: anchor ? anchorOf(anchor) : undefined,
      });
    }
    matches.sort((a, b) => b.count - a.count);
    matches = matches.slice(0, 2);
    if (matches.length > 0) {
      road = matches.some((match) => match.road === "literal")
        ? "literal"
        : "family";
    }
  }

  if (matches.length === 0) {
    for (const topic of topics) {
      if (topic.kind === "author" && handle && handle === topic.keyword) {
        const anchor = latestMember(topic, input.savesById);
        matches.push({
          keyword: topic.keyword,
          kind: topic.kind,
          strength: 60,
          count: topic.count,
          road: "literal",
          anchor: anchor ? anchorOf(anchor) : undefined,
        });
      }
      if (
        topic.kind === "meaning" &&
        topic.keyword !== "Other" &&
        topic.keywords.some((word) => tweetWords.has(word))
      ) {
        const anchor = latestMember(topic, input.savesById);
        matches.push({
          keyword: topic.keyword,
          kind: topic.kind,
          strength: 100,
          count: topic.count,
          road: "literal",
          anchor: anchor ? anchorOf(anchor) : undefined,
        });
      }
    }
    matches.sort((a, b) => b.strength - a.strength);
    matches = matches.slice(0, 2);
    if (matches.length > 0) road = "literal";
  }

  return { matches, road, trials };
}
