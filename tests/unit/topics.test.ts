import { readFileSync } from "node:fs";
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
  conceptBucketPercent: 24,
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

  it("falls back to the loudest shared words when no concept fits", () => {
    const topics = buildTopicsFromSaves(
      [
        save("1", "kubernetes scaling notes", [1, 0]),
        save("2", "kubernetes ingress guide", [0.99, 0.02]),
        save("3", "kubernetes deployment list", [0.98, 0.03]),
      ],
      options,
    );
    expect(topics[0]?.keyword).toMatch(/^kubernetes · /);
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
    expect(topics[0]?.keyword).toMatch(/^kubernetes · /);
  });

  it("joins synonyms when the meaning match is strong even without a shared word", () => {
    const topics = buildTopicsFromSaves(
      [
        save("1", "movie night", [1, 0]),
        save("2", "cinema list", [0.99, 0.1]),
      ],
      {
        ...options,
        concepts: [{ name: "Movies & TV", embedding: [1, 0] }],
      },
    );
    expect(topics).toHaveLength(1);
    expect(topics[0]).toMatchObject({ keyword: "Movies & TV", count: 2 });
  });

  it("keeps unrelated themes apart when the meaning match is only middling", () => {
    const topics = buildTopicsFromSaves(
      [
        save("1", "romantic dinner", [1, 0]),
        save("2", "football match", [0.36, 0.933]),
      ],
      options,
    );
    expect(topics).toEqual([]);
  });

  it("groups different sports under one broad topic", () => {
    const topics = buildTopicsFromSaves(
      [
        save("1", "football tactics", [0, 0, 1]),
        save("2", "cricket final", [0, 1, 0]),
        save("3", "basketball defense", [1, 0, 0]),
      ],
      {
        ...options,
        concepts: [
          { name: "Football", embedding: [0, 0, 1] },
          { name: "Cricket", embedding: [0, 1, 0] },
          { name: "Basketball", embedding: [1, 0, 0] },
        ],
        conceptGroups: {
          Football: "Sports",
          Cricket: "Sports",
          Basketball: "Sports",
        },
      },
    );
    expect(topics).toHaveLength(1);
    expect(topics[0]).toMatchObject({ keyword: "Sports", count: 3 });
  });

  it("keeps a specific concept name when it dominates its broad group", () => {
    const concepts = [
      { name: "AWS & Cloud", embedding: [1, 0] },
      { name: "Kubernetes & Docker", embedding: [0, 1] },
    ];
    const topics = buildTopicsFromSaves(
      [
        save("1", "aws lambda", [1, 0]),
        save("2", "ec2 autoscaling", [1, 0]),
        save("3", "s3 buckets", [1, 0]),
        save("4", "rds backups", [1, 0]),
        save("5", "kubernetes ingress", [0, 1]),
      ],
      {
        ...options,
        concepts,
        conceptGroups: {
          "AWS & Cloud": "Tech & Programming",
          "Kubernetes & Docker": "Tech & Programming",
        },
      },
    );
    expect(topics).toHaveLength(1);
    expect(topics[0]).toMatchObject({ keyword: "AWS & Cloud", count: 5 });
  });

  it("uses the broad group when no single concept dominates", () => {
    const concepts = [
      { name: "AWS & Cloud", embedding: [1, 0] },
      { name: "Kubernetes & Docker", embedding: [0, 1] },
    ];
    const topics = buildTopicsFromSaves(
      [
        save("1", "aws lambda", [1, 0]),
        save("2", "ec2 autoscaling", [1, 0]),
        save("3", "kubernetes ingress", [0, 1]),
      ],
      {
        ...options,
        concepts,
        conceptGroups: {
          "AWS & Cloud": "Tech & Programming",
          "Kubernetes & Docker": "Tech & Programming",
        },
      },
    );
    expect(topics).toHaveLength(1);
    expect(topics[0]).toMatchObject({
      keyword: "Tech & Programming",
      count: 3,
    });
  });

  it("uses Other when a cluster has no repeated word", () => {
    const topics = buildTopicsFromSaves(
      [
        save("1", "alpha one", [1, 0]),
        save("2", "beta two", [0.99, 0.01]),
      ],
      options,
    );
    expect(topics).toHaveLength(1);
    expect(topics[0]).toMatchObject({ keyword: "Other", count: 2 });
  });

  it("separates romance, movies, and sports saves", () => {
    const topics = buildTopicsFromSaves(
      [
        save("1", "romantic dinner date", [1, 0, 0]),
        save("2", "romantic letter", [1, 0, 0]),
        save("3", "movie review", [0, 1, 0]),
        save("4", "movie trailer", [0, 1, 0]),
        save("5", "football match", [0, 0, 1]),
        save("6", "football tactics", [0, 0, 1]),
      ],
      {
        ...options,
        concepts: [
          { name: "Movies & TV", embedding: [0, 1, 0] },
          { name: "Sports", embedding: [0, 0, 1] },
        ],
      },
    );
    expect(topics).toHaveLength(3);
    expect(topics.map((topic) => topic.keyword)).toEqual(
      expect.arrayContaining(["Movies & TV", "Sports"]),
    );
    expect(topics.some((topic) => topic.keyword.startsWith("romantic"))).toBe(
      true,
    );
  });

  it("keeps Other as the last topic", () => {
    const topics = buildTopicsFromSaves(
      [
        save("1", "alpha one", [1, 0]),
        save("2", "alpha two", [1, 0]),
        save("3", "alpha three", [1, 0]),
        save("4", "beta", [0, 1]),
        save("5", "gamma", [0.01, 0.99]),
      ],
      options,
    );
    expect(topics[topics.length - 1]?.keyword).toBe("Other");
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

describe("concept catalog", () => {
  it("covers everyday life as well as tech", () => {
    const data = JSON.parse(
      readFileSync("public/concepts.json", "utf8"),
    ) as { concepts: string[]; groups: Record<string, string[]> };
    expect(data.concepts.length).toBeGreaterThanOrEqual(100);
    expect(data.concepts).toEqual(
      expect.arrayContaining([
        "Movies & TV",
        "Romance & Relationships",
        "Sports",
        "Food & Recipes",
        "Health & Fitness",
      ]),
    );
    const grouped = Object.values(data.groups).flat();
    expect(grouped.sort()).toEqual([...data.concepts].sort());
  });
});
