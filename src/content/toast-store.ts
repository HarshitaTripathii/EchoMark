import { createToaster } from "@ui-sdk/react/toast";
import { sendMessage } from "../lib/messages";
import { actionLabel, wording } from "../lib/format";
import { DEFAULT_SETTINGS, type Settings } from "../lib/settings";
import type { Match } from "../lib/types";
import { addMissed } from "./missed-store";

export const toaster = createToaster();

type ToastUIState = {
  activeId: string | null;
};

let state: ToastUIState = { activeId: null };
const listeners = new Set<() => void>();
let settings: Settings = DEFAULT_SETTINGS;

function emit() {
  for (const listener of listeners) listener();
}

function setState(patch: Partial<ToastUIState>) {
  state = { ...state, ...patch };
  emit();
}

export function subscribeToasts(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getToastSnapshot(): ToastUIState {
  return state;
}

async function openSavedPost(match: Match) {
  const url = match.anchor?.url;
  if (!url) return;
  await sendMessage({
    kind: "mark-topic-opened",
    topic: match.keyword,
    kindOf: match.kind,
  }).catch(() => {});
  await sendMessage({ kind: "open-url", url }).catch(() => {});
}

export function tryToast(matches: Match[], nextSettings: Settings): void {
  settings = nextSettings;
  if (!settings.remindersEnabled) return;
  if (!matches || matches.length === 0) return;
  if (state.activeId) return;
  void attempt(matches, 0);
}

async function attempt(matches: Match[], index: number): Promise<void> {
  const match = matches[index];
  if (!match) return;

  const reply = await sendMessage({
    kind: "toast-request",
    topic: match.keyword,
    kindOf: match.kind,
  }).catch(() => null);

  if (reply?.allowed) {
    showToast(match);
    return;
  }
  if (reply?.reason === "gap" || reply?.reason === "reminders-off") return;
  await attempt(matches, index + 1);
}

function showToast(match: Match) {
  let id = "";
  id = toaster(wording(match), {
    duration: settings.toastLifetimeSeconds * 1000,
    action: {
      label: actionLabel(),
      onAction: () => void openSavedPost(match),
    },
    onDismiss: ({ reason }) => {
      if (state.activeId === id) setState({ activeId: null });
      if (
        reason === "timeout" ||
        reason === "imperative" ||
        reason === "swipe"
      ) {
        void addMissed(match);
      }
    },
  });
  setState({ activeId: id });
}

export function resetAfterClear(): void {
  toaster.dismiss();
  state = { activeId: null };
  emit();
}
