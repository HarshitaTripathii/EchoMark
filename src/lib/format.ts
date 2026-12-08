import type { Match } from "./types";

export function topicKey(match: Pick<Match, "kind" | "keyword">): string {
  return `${match.kind}:${match.keyword}`;
}

export function wording(match: Match): string {
  const posts = match.count === 1 ? "post" : "posts";
  return match.kind === "author"
    ? `You saved ${match.count} ${posts} from @${match.keyword}`
    : `You saved ${match.count} ${posts} about ${match.keyword}`;
}

export function actionLabel(match: Match): string {
  return `View ${match.count} ${match.count === 1 ? "post" : "posts"}`;
}

export function anchorLine(match: Match): string | undefined {
  const text = match.anchor?.text.replace(/\s+/g, " ").trim();
  if (!text) return undefined;
  const short = text.length > 92 ? `${text.slice(0, 89).trimEnd()}…` : text;
  return `From your saves: “${short}”`;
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
