// ─────────────────────────────────────────────────────────────
// The parser — turns X's big messy JSON into clean little tweet
// records.
//
// X changes its JSON shape sometimes, so this code is deliberately
// forgiving: if it doesn't understand something, it skips that
// piece quietly instead of crashing. Never trust X's shape 100%.
// ─────────────────────────────────────────────────────────────

// one clean record per saved tweet — this is ALL we keep
export type SavedTweet = {
  id: string;          // X's tweet id
  text: string;        // the tweet's text
  authorHandle: string; // e.g. "awscloud"
  authorName: string;  // e.g. "AWS Cloud"
  createdAt: string;   // when the tweet was posted
  url: string;         // link straight to the tweet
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

  // no id or no author? skip it quietly
  if (!id || !handle) return null;

  return {
    id: String(id),
    text: legacy?.full_text ?? "",
    authorHandle: handle,
    authorName: user?.name ?? handle,
    createdAt: legacy?.created_at ?? "",
    url: `https://x.com/${handle}/status/${id}`,
  };
}

export function parseBookmarksJson(json: any): SavedTweet[] {
  const found: SavedTweet[] = [];
  let timeline: any;

  // X has renamed this whole area at least once (Bookmarks →
  // History). Instead of guessing the exact key, we look at
  // whatever X put inside "data" and take the first thing that
  // actually looks like a timeline. Future-proof.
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

  // remove duplicates inside one page, just in case
  const seen = new Set<string>();
  return found.filter((t) => {
    if (seen.has(t.id)) return false;
    seen.add(t.id);
    return true;
  });
}
