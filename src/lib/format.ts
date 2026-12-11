import type { Match } from "./types";

export function topicKey(match: Pick<Match, "kind" | "keyword">): string {
  return `${match.kind}:${match.keyword}`;
}

export function wording(match: Match): string {
  return match.kind === "author"
    ? `Saved post from @${match.keyword}`
    : `Saved post: ${match.keyword}`;
}

export function actionLabel(): string {
  return "View post";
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
  return days === 1 ? "Synced 1 day ago" : `Synced ${days} days ago`;
}

export function savedOn(timestamp: number | undefined): string {
  if (!timestamp) return "Saved recently";
  return `Saved ${new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}
