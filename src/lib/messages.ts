import { browser } from "wxt/browser";
import type {
  InboxItem,
  LibraryOverview,
  Match,
  SaveRecord,
  SyncStatus,
  Topic,
} from "./types";
import type { Settings } from "./settings";

export type OffscreenRequest = {
  kind: "embed-offscreen";
  texts: string[];
  reqId: number;
};

export type OffscreenResponse = {
  reqId: number;
  vectors: (number[] | null)[] | null;
  error?: string;
};

export type BackgroundRequest =
  | { kind: "get-overview" }
  | { kind: "get-settings" }
  | { kind: "save-settings"; patch: Partial<Settings> }
  | { kind: "start-sync" }
  | { kind: "clear-library" }
  | { kind: "open-topic"; topic: string; kindOf: string }
  | { kind: "mark-topic-opened"; topic: string; kindOf: string }
  | { kind: "get-inbox" }
  | { kind: "close-current-tab" }
  | { kind: "get-topic-tweets"; topic: string; kindOf: string }
  | { kind: "analyze-tweet"; text: string; handle: string; id: string }
  | { kind: "bookmarks-response"; body: unknown }
  | { kind: "sync-heartbeat"; running: boolean; count: number }
  | { kind: "toast-request"; topic: string; kindOf: string }
  | { kind: "get-sync-status" };

export type BackgroundResponse = {
  "get-overview": LibraryOverview;
  "get-settings": Settings;
  "save-settings": Settings;
  "start-sync": { ok: boolean };
  "clear-library": { ok: boolean };
  "open-topic": { ok: boolean };
  "mark-topic-opened": { ok: boolean };
  "get-inbox": { items: InboxItem[]; keepPinVisible: boolean };
  "close-current-tab": { ok: boolean };
  "get-topic-tweets": { tweets: SaveRecord[] };
  "analyze-tweet": { matches: Match[]; road: string };
  "bookmarks-response": { stored: number; total: number };
  "sync-heartbeat": boolean;
  "toast-request": { allowed: boolean; reason?: string };
  "get-sync-status": SyncStatus;
};

export function sendMessage<K extends BackgroundRequest["kind"]>(
  request: Extract<BackgroundRequest, { kind: K }>,
): Promise<BackgroundResponse[K]> {
  try {
    return Promise.resolve(
      browser.runtime.sendMessage(request),
    ) as Promise<BackgroundResponse[K]>;
  } catch (error) {
    return Promise.reject(error);
  }
}

export function isBackgroundAlive(): boolean {
  try {
    return Boolean(browser.runtime?.id);
  } catch {
    return false;
  }
}
