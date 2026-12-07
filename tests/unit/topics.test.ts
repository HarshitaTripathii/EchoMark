import { describe, expect, it } from "vitest";
import { buildTopicsFromSaves, extractWords } from "@/lib/topics";
import type { SaveRecord } from "@/lib/types";

function save(
  id: string,
  text: string,
  embedding: number[] | undefined,
  authorHandle = `user-${id}`,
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

const options = {
  minTweets: 2,
  limit: 10,
  clusterSimilarityPercent: 50,
  conceptMatchPercent: 42,
  concepts: [],
};

describe("extractWords", () => {
  it("removes links, punctuation, stopwords and bare numbers", () => {
    expect(
      extractWords("The AWS https://t.co/x EC2 bucket 2024 is great #cloud"),
    ).toEqual(["aws", "ec2", "bucket", "cloud"]);
  });
});

describe("buildTopicsFromSaves", () => {
  it("clusters saves by meaning and names the cluster from the concept catalog", () => {
    const topics = buildTopicsFromSaves(
      [
        save("1", "kubernetes scaling notes", [1, 0]),
        save("2", "kubernetes ingress guide", [0.99, 0.02]),
        save("3", "kubernetes deployment list", [0.98, 0.03]),
      ],
      {
        ...options,
        concepts: [{ name: "Kubernetes & Docker", embedding: [1, 0] }],
      },
    );
    expect(topics).toHaveLength(1);
    expect(topics[0]).toMatchObject({
      keyword: "Kubernetes & Docker",
      kind: "meaning",
      count: 3,
    });
  });

  it("falls back to the two loudest words when no concept fits", () => {
    const topics = buildTopicsFromSaves(
      [
        save("1", "kubernetes scaling notes", [1, 0]),
        save("2", "kubernetes ingress guide", [0.99, 0.02]),
        save("3", "kubernetes deployment list", [0.98, 0.03]),
      ],
      options,
    );
    expect(topics[0]?.keyword).toBe("kubernetes · scaling");
    expect(topics[0]?.keywords).toContain("kubernetes");
  });

  it("ignores a concept catalog with a different dimension", () => {
    const topics = buildTopicsFromSaves(
      [
        save("1", "kubernetes scaling notes", [1, 0]),
        save("2", "kubernetes ingress guide", [0.99, 0.02]),
      ],
      {
        ...options,
        concepts: [{ name: "Wrong Size", embedding: [1, 0, 0, 0] }],
      },
    );
    expect(topics[0]?.keyword).toBe("kubernetes · scaling");
  });

  it("creates author topics for handles you save often", () => {
    const topics = buildTopicsFromSaves(
      [
        save("1", "one", [1, 0], "awscloud"),
        save("2", "two", [0, 1], "awscloud"),
      ],
      { ...options, minTweets: 2 },
    );
    const author = topics.find((topic) => topic.kind === "author");
    expect(author).toMatchObject({ keyword: "awscloud", count: 2 });
  });

  it("skips saves without an embedding and piles below the minimum", () => {
    const topics = buildTopicsFromSaves(
      [
        save("1", "kubernetes", undefined),
        save("2", "kubernetes", [1, 0]),
        save("3", "kubernetes", [0.99, 0.01]),
      ],
      { ...options, minTweets: 3 },
    );
    expect(topics).toEqual([]);
  });

  it("returns the biggest topics first and respects the limit", () => {
    const topics = buildTopicsFromSaves(
      [
        save("1", "alpha one", [1, 0]),
        save("2", "alpha two", [1, 0]),
        save("3", "alpha three", [1, 0]),
        save("4", "beta one", [0, 1]),
        save("5", "beta two", [0, 1]),
      ],
      { ...options, limit: 1 },
    );
    expect(topics).toHaveLength(1);
    expect(topics[0]?.count).toBe(3);
  });
});
