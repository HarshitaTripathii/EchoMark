import { browser } from "wxt/browser";
import { sendMessage } from "../lib/messages";
import { topicKey, wording } from "../lib/format";
import type { Match, MissedItem } from "../lib/types";

const MISSED_KEY = "echomarkMissed";
export const MISSED_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_MISSED = 10;

type MissedState = { items: MissedItem[] };
let state: MissedState = { items: [] };
const listeners = new Set<() => void>();
let expiryTimer: ReturnType<typeof setTimeout> | undefined;
let sequence = 0;

function emit() {
  for (const listener of listeners) listener();
}

function setState(items: MissedItem[]) {
  state = { items };
  emit();
}

function scheduleExpiry() {
  if (expiryTimer) clearTimeout(expiryTimer);
  expiryTimer = undefined;
  if (state.items.length === 0) return;
  const next = Math.min(...state.items.map((item) => item.expiresAt));
  expiryTimer = setTimeout(
    () => {
      void refreshMissed();
    },
    Math.max(0, next - Date.now()),
  );
}

function prune(items: MissedItem[]): MissedItem[] {
  const now = Date.now();
  return items.filter((item) => item.expiresAt > now);
}

async function write(items: MissedItem[]) {
  setState(items);
  scheduleExpiry();
  await browser.storage.local.set({ [MISSED_KEY]: items });
}

export async function refreshMissed(): Promise<void> {
  const saved = await browser.storage.local.get(MISSED_KEY);
  const items = prune(
    Array.isArray(saved[MISSED_KEY])
      ? (saved[MISSED_KEY] as MissedItem[])
      : [],
  );
  setState(items);
  scheduleExpiry();
  if (items.length !== (saved[MISSED_KEY] as MissedItem[] | undefined)?.length) {
    await browser.storage.local.set({ [MISSED_KEY]: items });
  }
}

export function subscribeMissed(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getMissedSnapshot(): MissedState {
  return state;
}

export async function addMissed(match: Match): Promise<void> {
  const url = match.anchor?.url;
  if (!url) return;
  const key = topicKey(match);
  const item: MissedItem = {
    id: `missed-${Date.now()}-${++sequence}`,
    key,
    keyword: match.keyword,
    kind: match.kind,
    title: wording(match),
    url,
    expiresAt: Date.now() + MISSED_TTL_MS,
  };
  const items = [
    ...state.items.filter((existing) => existing.key !== key),
    item,
  ].slice(-MAX_MISSED);
  await write(items);
}

export async function openMissed(item: MissedItem): Promise<void> {
  await removeMissed(item.id);
  await sendMessage({
    kind: "mark-topic-opened",
    topic: item.keyword,
    kindOf: item.kind,
  }).catch(() => {});
  await sendMessage({ kind: "open-url", url: item.url }).catch(() => {});
}

export async function removeMissed(id: string): Promise<void> {
  await write(state.items.filter((item) => item.id !== id));
}

export async function clearMissed(): Promise<void> {
  if (expiryTimer) clearTimeout(expiryTimer);
  expiryTimer = undefined;
  setState([]);
  await browser.storage.local.remove(MISSED_KEY);
}

void refreshMissed();

browser.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.echomarkMissed) void refreshMissed();
  if (changes.echomarkClearAt) void clearMissed();
});
