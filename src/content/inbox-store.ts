import { browser } from "wxt/browser";
import { sendMessage } from "../lib/messages";
import type { InboxItem } from "../lib/types";

type InboxState = {
  items: InboxItem[];
  keepPinVisible: boolean;
  loaded: boolean;
};

let state: InboxState = {
  items: [],
  keepPinVisible: true,
  loaded: false,
};
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function setState(patch: Partial<InboxState>) {
  state = { ...state, ...patch };
  emit();
}

export function subscribeInbox(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getInboxSnapshot(): InboxState {
  return state;
}

export async function refreshInbox(): Promise<void> {
  try {
    const reply = await sendMessage({ kind: "get-inbox" });
    if (!reply) return;
    setState({
      items: reply.items,
      keepPinVisible: reply.keepPinVisible,
      loaded: true,
    });
  } catch {
    // The pin quietly retries on the next storage change.
  }
}

function removeItem(key: string) {
  setState({ items: state.items.filter((item) => item.key !== key) });
}

export function openTopic(topic: string, kindOf: string): void {
  removeItem(`${kindOf}:${topic}`);
  sendMessage({ kind: "open-topic", topic, kindOf }).catch(() => {
    void refreshInbox();
  });
}

export function openInboxItem(item: InboxItem): void {
  openTopic(item.keyword, item.kind);
}

void refreshInbox();

browser.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.echomarkInbox || changes.echomarkSettings) {
    void refreshInbox();
  }
});
