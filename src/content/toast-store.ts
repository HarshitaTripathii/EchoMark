import { createToaster } from "@ui-sdk/react/toast";
import { sendMessage } from "../lib/messages";
import { topicKey, whyLine, wording } from "../lib/format";
import { DEFAULT_SETTINGS, type Settings } from "../lib/settings";
import type { Match } from "../lib/types";

export const toaster = createToaster();

export type MissedToast = { id: string; match: Match };

type ToastUIState = {
  activeId: string | null;
  missed: MissedToast[];
};

let state: ToastUIState = { activeId: null, missed: [] };
const listeners = new Set<() => void>();

let settings: Settings = DEFAULT_SETTINGS;
let toastedCounts = new Map<string, number>();
let toastsThisSession = 0;
let lastToastShownAt = 0;
let handleTimer: ReturnType<typeof setTimeout> | undefined;
let missedSequence = 0;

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

function keepRecallHandleAlive() {
  if (handleTimer) clearTimeout(handleTimer);
  handleTimer = setTimeout(() => {
    setState({ missed: [] });
  }, settings.recallHandleSeconds * 1000);
}

function park(match: Match) {
  const key = topicKey(match);
  if (state.missed.some((item) => topicKey(item.match) === key)) return;
  const missed = [
    ...state.missed,
    { id: `missed-${++missedSequence}`, match },
  ].slice(-5);
  setState({ missed });
  keepRecallHandleAlive();
}


function openTopic(match: Match) {
  sendMessage({
    kind: "toast-clicked",
    topic: match.keyword,
    kindOf: match.kind,
  }).catch(() => {});
  sendMessage({
    kind: "open-topic",
    topic: match.keyword,
    kindOf: match.kind,
  }).catch(() => {});
}

export function recallMissed(item: MissedToast) {
  openTopic(item.match);
  const missed = state.missed.filter((candidate) => candidate.id !== item.id);
  setState({ missed });
  if (missed.length === 0 && handleTimer) {
    clearTimeout(handleTimer);
    handleTimer = undefined;
  }
}


export function tryToast(matches: Match[], nextSettings: Settings): void {
  settings = nextSettings;
  if (!settings.remindersEnabled) return;
  if (!matches || matches.length === 0) return;

  if (toastsThisSession >= settings.maxToastsPerSession) return;
  if (
    Date.now() - lastToastShownAt <
    settings.minGapBetweenToastsMinutes * 60_000
  ) {
    return;
  }

  const top = matches.find(
    (match) =>
      (toastedCounts.get(topicKey(match)) ?? 0) <
      settings.toastsPerTopicPerSession,
  );
  if (!top) return;

  sendMessage({
    kind: "toast-request",
    topic: top.keyword,
    kindOf: top.kind,
  })
    .then((reply) => {
      if (!reply?.allowed) return;
      const key = topicKey(top);
      toastedCounts.set(key, (toastedCounts.get(key) ?? 0) + 1);
      toastsThisSession++;
      lastToastShownAt = Date.now();
      showToast(top);
    })
    .catch(() => {});
}

function showToast(match: Match) {
  let id = "";
  id = toaster(wording(match), {
    description: whyLine(match),
    duration: settings.toastLifetimeSeconds * 1000,
    action: {
      label: "View saved posts",
      onAction: () => openTopic(match),
    },
    onDismiss: ({ reason }) => {
      if (state.activeId === id) setState({ activeId: null });
      if (
        reason === "timeout" ||
        reason === "imperative" ||
        reason === "swipe"
      ) {
        park(match);
      }
    },
  });
  setState({ activeId: id });
}

