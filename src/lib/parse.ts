import type { SavedTweet } from "./types";

function dig(obj: any, ...path: string[]): any {
  let current = obj;
  for (const key of path) {
    if (current === null || current === undefined) return undefined;
    current = current[key];
  }
  return current;
}

function dedupe(tweets: SavedTweet[]): SavedTweet[] {
  const seen = new Set<string>();
  return tweets.filter((tweet) => {
    if (seen.has(tweet.id)) return false;
    seen.add(tweet.id);
    return true;
  });
}

function tweetFromItem(item: any): SavedTweet | null {
  let result = dig(item, "tweet_results", "result");
  if (!result) return null;

  if (result.__typename === "TweetWithVisibilityResults") {
    result = result.tweet;
  }

  const legacy = result.legacy;
  const id = result.rest_id ?? legacy?.id_str;
  const user = dig(result, "core", "user_results", "result", "legacy");
  const handle = user?.screen_name;
  if (!id) return null;

  const safeHandle = handle ?? "unknown";
  return {
    id: String(id),
    text: legacy?.full_text ?? "",
    authorHandle: safeHandle,
    authorName: user?.name ?? safeHandle,
    createdAt: legacy?.created_at ?? "",
    url:
      safeHandle !== "unknown"
        ? `https://x.com/${safeHandle}/status/${id}`
        : `https://x.com/i/web/status/${id}`,
  };
}

function parseWithMap(json: any): SavedTweet[] {
  const found: SavedTweet[] = [];
  let timeline: any;

  const data = json?.data;
  if (data && typeof data === "object") {
    for (const key of Object.keys(data)) {
      const candidate = data[key]?.timeline;
      if (candidate && Array.isArray(candidate.instructions)) {
        timeline = candidate;
        break;
      }
    }
  }

  if (!timeline) {
    timeline =
      dig(json, "data", "bookmark_timeline_v2", "timeline") ??
      dig(json, "data", "bookmark_timeline", "timeline");
  }
  if (!timeline) return found;

  const entries: any[] = [];
  for (const instruction of timeline.instructions ?? []) {
    if (
      instruction?.type === "TimelineAddEntries" &&
      Array.isArray(instruction.entries)
    ) {
      entries.push(...instruction.entries);
    }
  }

  for (const entry of entries) {
    const content = entry?.content ?? {};
    if (content.__typename === "TimelineTimelineItem") {
      const tweet = tweetFromItem(content.itemContent);
      if (tweet) found.push(tweet);
    }
    if (content.__typename === "TimelineTimelineModule") {
      for (const item of content.items ?? []) {
        const tweet = tweetFromItem(item?.itemContent);
        if (tweet) found.push(tweet);
      }
    }
  }

  return dedupe(found);
}

const SKIP_KEYS = new Set(["quoted_status_result", "retweeted_status_result"]);

function sweep(node: any, found: SavedTweet[]): void {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) sweep(item, found);
    return;
  }

  let candidate = node;
  if (
    candidate.__typename === "TweetWithVisibilityResults" &&
    candidate.tweet
  ) {
    candidate = candidate.tweet;
  }

  const legacy = candidate.legacy;
  const id = candidate.rest_id;
  if (id && legacy && typeof legacy.full_text === "string") {
    const user = dig(candidate, "core", "user_results", "result", "legacy");
    const handle = user?.screen_name ?? "unknown";
    found.push({
      id: String(id),
      text: legacy.full_text,
      authorHandle: handle,
      authorName: user?.name ?? handle,
      createdAt: legacy.created_at ?? "",
      url:
        handle !== "unknown"
          ? `https://x.com/${handle}/status/${id}`
          : `https://x.com/i/web/status/${id}`,
    });
  }

  for (const key of Object.keys(node)) {
    if (SKIP_KEYS.has(key)) continue;
    sweep(node[key], found);
  }
}

function parseWithDetector(json: any): SavedTweet[] {
  const found: SavedTweet[] = [];
  sweep(json, found);
  return dedupe(found);
}

export function parseBookmarksJson(json: any): SavedTweet[] {
  const mapped = parseWithMap(json);
  if (mapped.length > 0) return mapped;
  return parseWithDetector(json);
}
