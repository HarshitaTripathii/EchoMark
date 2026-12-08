import { browser } from "wxt/browser";
import { topicKey } from "../lib/format";
import type { InboxItem, Match } from "../lib/types";

const INBOX_KEY = "echomarkInbox";
const QUIET_KEY = "echomarkQuiet";

function sortInbox(items: InboxItem[]): InboxItem[] {
  return [...items].sort((a, b) => b.lastMatchedAt - a.lastMatchedAt);
}

async function readInbox(): Promise<InboxItem[]> {
  const saved = await browser.storage.local.get(INBOX_KEY);
  return Array.isArray(saved[INBOX_KEY])
    ? (saved[INBOX_KEY] as InboxItem[])
    : [];
}

async function writeInbox(items: InboxItem[]): Promise<void> {
  await browser.storage.local.set({ [INBOX_KEY]: sortInbox(items) });
}

function prune(items: InboxItem[], archiveDays: number): InboxItem[] {
  const cutoff = Date.now() - archiveDays * 86_400_000;
  return items.filter((item) => item.lastMatchedAt >= cutoff);
}

export async function getInbox(archiveDays: number): Promise<InboxItem[]> {
  const items = prune(await readInbox(), archiveDays);
  await writeInbox(items);
  return sortInbox(items);
}

export async function upsertInbox(
  matches: Match[],
  archiveDays: number,
): Promise<void> {
  if (matches.length === 0) return;

  const [items, saved] = await Promise.all([
    readInbox(),
    browser.storage.local.get(QUIET_KEY),
  ]);
  const quiet = (saved[QUIET_KEY] as Record<string, number>) ?? {};
  const byKey = new Map(items.map((item) => [item.key, item]));
  const now = Date.now();

  for (const match of matches) {
    const key = topicKey(match);
    const existing = byKey.get(key);
    const resting = (quiet[key] ?? 0) > now;

    // A topic you already opened is not re-added while it is resting.
    if (!existing && resting) continue;

    byKey.set(key, {
      key,
      keyword: match.keyword,
      kind: match.kind,
      count: match.count,
      firstMatchedAt: existing?.firstMatchedAt ?? now,
      lastMatchedAt: now,
      anchor: match.anchor ?? existing?.anchor,
    });
  }

  await writeInbox(prune([...byKey.values()], archiveDays));
}

export async function removeInboxItem(key: string): Promise<void> {
  const items = await readInbox();
  await writeInbox(items.filter((item) => item.key !== key));
}

export async function clearInbox(): Promise<void> {
  await browser.storage.local.remove(INBOX_KEY);
}
