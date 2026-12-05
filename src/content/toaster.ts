// ─────────────────────────────────────────────────────────────
// THE TOAST — Milestone 5. EchoMark's voice.
//
// The full five-gate ritual, so one toast = one worth interrupting:
//
//   gate 1  user paused & is reading        (the Watcher decided)
//   gate 2  match strength ≥ 50%            (the Brain decided)
//   gate 3  topic has ≥ 3 saves             (the Brain decided)
//   gate 4  this topic hasn't toasted yet this session,
//           fewer than 3 toasts so far, 10-minute gap  ← here + background
//   gate 5  topic not sleeping (clicked=7 days, ignored=24h) ← background
//
// Rules of the voice:
//   • one topic speaks once per session
//   • the whole toast is the button — click anywhere to view saves
//   • moving on (scrolling) makes it vanish instantly
// ─────────────────────────────────────────────────────────────

import { SETTINGS } from "../settings";

// session memory (this tab's life; the brain holds the long-term memory)
let toastedThisSession = new Set<string>();
let toastsThisSession = 0;
let lastToastShownAt = 0;

let toastEl: HTMLDivElement | null = null;
let toastTimer: number | undefined;

type Match = { keyword: string; kind: string; strength: number; count: number };

function topicKey(m: Match): string {
  return `${m.kind}:${m.keyword}`;
}

function wording(m: Match): string {
  return m.kind === "author"
    ? `You've saved ${m.count} posts from @${m.keyword}`
    : `You have ${m.count} saved posts about ${m.keyword}`;
}

// called by the Watcher whenever a reading moment matched topics
export function tryToast(matches: Match[]) {
  if (!matches || matches.length === 0) return;

  // session caps (gate 4, the local half)
  if (toastsThisSession >= SETTINGS.maxToastsPerSession) return;
  if (Date.now() - lastToastShownAt < SETTINGS.minGapBetweenToastsMinutes * 60_000) return;

  // first match this session hasn't toasted yet
  const top = matches.find((m) => !toastedThisSession.has(topicKey(m)));
  if (!top) return;

  // ask the brain: is this topic sleeping? has enough time passed? (gate 5)
  try {
    chrome.runtime.sendMessage(
      { kind: "toast-request", topic: top.keyword, kindOf: top.kind },
      (reply: any) => {
        if (chrome.runtime.lastError || !reply?.allowed) return;
        toastedThisSession.add(topicKey(top));
        toastsThisSession++;
        lastToastShownAt = Date.now();
        showToast(top);
      }
    );
  } catch {
    /* ghost — ignore */
  }
}

// ── the voice itself ──────────────────────────────────────────
function showToast(m: Match) {
  removeToast(); // one voice at a time

  toastEl = document.createElement("div");
  toastEl.className = "echomark-toast";

  const pin = document.createElement("span");
  pin.textContent = "📌 ";
  const line = document.createElement("span");
  line.textContent = wording(m);
  const hint = document.createElement("div");
  hint.className = "echomark-toast-hint";
  hint.textContent = "View them →";

  toastEl.append(pin, line, hint);

  Object.assign(toastEl.style, {
    position: "fixed",
    bottom: "16px",
    right: "16px",
    zIndex: "9999",
    background: "#15202b",
    color: "#e7e9ea",
    border: "1px solid #1d9bf0",
    borderRadius: "14px",
    padding: "14px 18px",
    font: "14px system-ui, sans-serif",
    boxShadow: "0 6px 20px rgba(0,0,0,0.5)",
    maxWidth: "300px",
    cursor: "pointer",
  } satisfies Partial<CSSStyleDeclaration>);
  hint.style.cssText =
    "margin-top:6px;color:#1d9bf0;font-size:12px;font-weight:600";

  document.body.appendChild(toastEl);

  // the whole toast is the button — click to see your saves
  toastEl.addEventListener("click", () => {
    // tell the brain: the reminder WORKED — let this topic sleep long
    try {
      chrome.runtime.sendMessage({ kind: "toast-clicked", topic: m.keyword, kindOf: m.kind });
    } catch {
      /* ignore */
    }
    // open EchoMark's own page with this topic's saves
    const url = chrome.runtime.getURL(
      `saves/saves.html?topic=${encodeURIComponent(m.keyword)}&kind=${m.kind}`
    );
    window.open(url, "_blank");
    removeToast();
  });

  // walking away = the toast politely leaves too
  window.addEventListener("scroll", removeToast, { capture: true, once: true });

  // and it never overstays its welcome
  toastTimer = window.setTimeout(removeToast, SETTINGS.toastLifetimeSeconds * 1000);
}

function removeToast() {
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = undefined;
  }
  toastEl?.remove();
  toastEl = null;
}
