import type { Match } from "./types";

export function topicKey(match: Pick<Match, "kind" | "keyword">): string {
  return `${match.kind}:${match.keyword}`;
}

export function wording(match: Match): string {
  return match.kind === "author"
    ? `You've saved ${match.count} posts from @${match.keyword}`
    : `You have ${match.count} saved posts about ${match.keyword}`;
}

export function whyLine(match: Match): string {
  if (match.road === "meaning") return `Matched by meaning · ${match.strength}%`;
  if (match.road === "family") return "Matched by topic family";
  return "Matched by an exact topic word";
}

export function relativeTime(timestamp: number | null): string {
  if (!timestamp) return "Not synced yet";
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 60) return "Synced just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `Synced ${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Synced ${hours}h ago`;
  const days = Math.round(hours / 24);
  return `Synced ${days}d ago`;
}

export function savedOn(timestamp: number | undefined): string {
  if (!timestamp) return "Saved recently";
  return `Saved ${new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}
