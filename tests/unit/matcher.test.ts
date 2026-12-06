import { describe, expect, it } from "vitest";
import { analyzeReading } from "@/lib/matcher";
import type { SaveRecord, Topic } from "@/lib/types";

function save(
  id: string,
  text: string,
  embedding: number[],
  authorHandle = "dev",
): SaveRecord {
  return {
    id,
    text,
    embedding,
    authorHandle,
    authorName: authorHandle,
    createdAt: "",
    url: `https://x.com/${authorHandle}/status/${id}`,
    savedAt: 1,
  };
}

const kubernetesTopic: Topic = {
  keyword: "Kubernetes",
  kind: "meaning",
  count: 2,
  tweetIds: ["1", "2"],
  keywords: ["kubernetes", "scaling"],
};

const base = {
  topics: [kubernetesTopic],
  savesById: new Map([
    ["1", save("1", "kubernetes scaling", [0.95, 0.1])],
    ["2", save("2", "kubernetes pods", [0.9, 0.2])],
  ]),
  families: new Map<string, string>(),
  meaningMatchPercent: 45,
  minSavesForMatch: 2,
};

describe("analyzeReading", () => {
  it("matches by meaning and puts meaning first", () => {
    const result = analyzeReading({
      ...base,
      text: "how to autoscale a cluster",
      handle: "someone",
      currentVector: [1, 0],
    });
    expect(result.road).toBe("meaning");
    expect(result.matches[0]).toMatchObject({
      keyword: "Kubernetes",
      kind: "meaning",
      road: "meaning",
    });
    expect(result.matches[0]!.strength).toBeGreaterThanOrEqual(45);
  });

  it("falls back to the family dictionary when meaning is unavailable", () => {
    const result = analyzeReading({
      ...base,
      text: "eks cluster notes",
      handle: "someone",
      currentVector: null,
      families: new Map([
        ["eks", "kubernetes"],
        ["kubernetes", "kubernetes"],
      ]),
    });
    expect(result.road).toBe("family");
    expect(result.matches[0]).toMatchObject({
      keyword: "Kubernetes",
      road: "family",
      strength: 75,
    });
  });

  it("falls back to a literal topic word", () => {
    const result = analyzeReading({
      ...base,
      text: "kubernetes is still hard",
      handle: "someone",
      currentVector: null,
    });
    expect(result.road).toBe("literal");
    expect(result.matches[0]).toMatchObject({
      keyword: "Kubernetes",
      road: "literal",
      strength: 100,
    });
  });

  it("matches an author you save often", () => {
    const result = analyzeReading({
      ...base,
      topics: [
        {
          keyword: "awscloud",
          kind: "author",
          count: 4,
          tweetIds: ["1"],
          keywords: ["awscloud"],
        },
      ],
      text: "hello world",
      handle: "AWSCloud",
      currentVector: null,
    });
    expect(result.road).toBe("literal");
    expect(result.matches[0]).toMatchObject({
      keyword: "awscloud",
      kind: "author",
      strength: 60,
    });
  });

  it("stays quiet when nothing is close", () => {
    const result = analyzeReading({
      ...base,
      text: "sourdough starter recipe",
      handle: "someone",
      currentVector: [0, 1],
    });
    expect(result.road).toBe("none");
    expect(result.matches).toEqual([]);
  });

  it("ignores a pile smaller than the minimum", () => {
    const result = analyzeReading({
      ...base,
      topics: [{ ...kubernetesTopic, count: 1, tweetIds: ["1"] }],
      text: "kubernetes",
      handle: "someone",
      currentVector: [1, 0],
    });
    expect(result.road).toBe("literal");
  });
});
