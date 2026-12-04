// ─────────────────────────────────────────────────────────────
// The parser — turns X's big messy JSON into clean little tweet
// records.
//
// Two brains, tried in order:
//   1. THE MAP    — walks X's known container structure (fast, precise)
//   2. THE METAL DETECTOR — if the map fails because X renamed
//      things again, we sweep the ENTIRE JSON for anything
//      tweet-shaped. Slower, but X can't hide from it.
// ─────────────────────────────────────────────────────────────

// one clean record per saved tweet — this is ALL we keep
export type SavedTweet = {
  id: string;           // X's tweet id
  text: string;         // the tweet's text
  authorHandle: string; // e.g. "awscloud"
  authorName: string;   // e.g. "AWS Cloud"
  createdAt: string;    // when the tweet was posted
  url: string;          // link straight to the tweet
};

// a tiny safe shovel: dig into nested objects without ever crashing
function dig(obj: any, ...path: string[]): any {
  let current = obj;
  for (const key of path) {
    if (current === null || current === undefined) return undefined;
    current = current[key];
  }
  return current;
}

// remove duplicates by tweet id
function dedupe(tweets: SavedTweet[]): SavedTweet[] {
  const seen = new Set<string>();
  return tweets.filter((t) => {
    if (seen.has(t.id)) return false;
    seen.add(t.id);
    return true;
  });
}

// ═════════════════════════════════════════════════════════════
// BRAIN 1: THE MAP — X's known container structure
// ═════════════════════════════════════════════════════════════

// take one tweet-shaped blob out of X's JSON, or return null
function tweetFromItem(item: any): SavedTweet | null {
  let result = dig(item, "tweet_results", "result");
  if (!result) return null;

  // sometimes X wraps the tweet one extra layer deep
  if (result.__typename === "TweetWithVisibilityResults") {
    result = result.tweet;
  }

  const legacy = result.legacy;
  const id = result.rest_id ?? legacy?.id_str;
  const user = dig(result, "core", "user_results", "result", "legacy");
  const handle = user?.screen_name;

  // no id? skip it quietly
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

  // X has renamed this whole area at least once (Bookmarks →
  // History). Instead of guessing the exact key, we look at
  // whatever X put inside "data" and take the first thing that
  // actually looks like a timeline.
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

  // old names as backup, in case X uses them again
  if (!timeline) {
    timeline =
      dig(json, "data", "bookmark_timeline_v2", "timeline") ??
      dig(json, "data", "bookmark_timeline", "timeline");
  }

  if (!timeline) return found;

  // entries live inside instructions of type "TimelineAddEntries"
  const entries: any[] = [];
  for (const instruction of timeline.instructions ?? []) {
    if (instruction?.type === "TimelineAddEntries" && Array.isArray(instruction.entries)) {
      entries.push(...instruction.entries);
    }
  }

  for (const entry of entries) {
    const content = entry?.content ?? {};

    // single tweets
    if (content.__typename === "TimelineTimelineItem") {
      const tweet = tweetFromItem(content.itemContent);
      if (tweet) found.push(tweet);
    }

    // threads / modules (a group of tweets in one entry)
    if (content.__typename === "TimelineTimelineModule") {
      for (const item of content.items ?? []) {
        const tweet = tweetFromItem(item?.itemContent);
        if (tweet) found.push(tweet);
      }
    }
  }

  return dedupe(found);
}

// ═════════════════════════════════════════════════════════════
// BRAIN 2: THE METAL DETECTOR — sweep everything
// ═════════════════════════════════════════════════════════════

// these hold tweets quoted/retweeted INSIDE a saved tweet —
// not the saves themselves. Skip them so the library stays honest.
const SKIP_KEYS = new Set(["quoted_status_result", "retweeted_status_result"]);

function sweep(node: any, found: SavedTweet[]): void {
  if (!node || typeof node !== "object") return;

  if (Array.isArray(node)) {
    for (const item of node) sweep(item, found);
    return;
  }

  // unwrap X's extra packaging layer if present
  let candidate = node;
  if (candidate.__typename === "TweetWithVisibilityResults" && candidate.tweet) {
    candidate = candidate.tweet;
  }

  // does this object look like a tweet?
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

  // keep walking, whatever X called the boxes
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

// ═════════════════════════════════════════════════════════════
// THE ENTRY — try the map, fall back to the detector
// ═════════════════════════════════════════════════════════════

export function parseBookmarksJson(json: any): SavedTweet[] {
  const mapped = parseWithMap(json);
  if (mapped.length > 0) return mapped;

  const detected = parseWithDetector(json);
  if (detected.length > 0) {
    console.log("[EchoMark] 🧲 the map missed, but the metal detector found tweets");
  }
  return detected;
}
