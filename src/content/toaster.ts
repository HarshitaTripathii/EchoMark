// ─────────────────────────────────────────────────────────────
// THE TOAST — EchoMark's voice. Now with a second chance.
//
// THE WATERFALL PRIORITY (locked): meaning → family → literal.
// The toast says which road matched, so the user always sees the
// "why" — honesty builds trust.
//
// THE RECALL HANDLE (for busy eyes):
//   a toast lives 8 seconds; a scrolling user may miss it. So when
//   a toast dies UNSEEN, a small handle stays — a button with a
//   horizontal line touching it, wearing a count badge. Click it
//   and the missed toasts come back. The handle waits one full
//   minute, then everything goes silent again.
//
// Rules of the voice:
//   • one topic speaks once per session
//   • the whole toast is the button
//   • clicking (now or via recall) = the reminder worked → 7-day sleep
//   • no sound. ever.
// ─────────────────────────────────────────────────────────────

import { SETTINGS } from "../settings";

type Match = {
  keyword: string;
  kind: string;
  strength: number;
  count: number;
  road: string;
};

// session memory (this tab's life; the brain holds the long-term memory)
let toastedThisSession = new Set<string>();
let toastsThisSession = 0;
let lastToastShownAt = 0;

let toastEl: HTMLDivElement | null = null;
let toastTimer: number | undefined;
let toastClicked = false;
let currentToast: Match | null = null;

// the second chance (the recall handle + its list)
const MISSED_LIMIT = 5;
let missed: Match[] = [];
let handleEl: HTMLDivElement | null = null;
let handleTimer: number | undefined;
let recallEl: HTMLDivElement | null = null;
let recallTimer: number | undefined;

function topicKey(m: Match): string {
  return `${m.kind}:${m.keyword}`;
}

function wording(m: Match): string {
  return m.kind === "author"
    ? `You've saved ${m.count} posts from @${m.keyword}`
    : `You have ${m.count} saved posts about ${m.keyword}`;
}

// the honest "why" line — which road matched
function whyLine(m: Match): string {
  if (m.road === "meaning") return `matched: meaning ${m.strength}%`;
  if (m.road === "family") return "matched: topic family";
  return "matched: exact topic word";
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
  removeToast(false); // one voice at a time

  toastClicked = false;
  currentToast = m;

  toastEl = document.createElement("div");

  const pin = document.createElement("span");
  pin.textContent = "📌 ";
  const line = document.createElement("span");
  line.textContent = wording(m);
  const why = document.createElement("div");
  why.textContent = whyLine(m);
  why.style.cssText =
    "margin-top:4px;color:#8899a6;font-size:11px";
  const hint = document.createElement("div");
  hint.className = "echomark-toast-hint";
  hint.textContent = "View them →";
  hint.style.cssText =
    "margin-top:6px;color:#1d9bf0;font-size:12px;font-weight:600";

  toastEl.append(pin, line, why, hint);

  Object.assign(toastEl.style, {
    position: "fixed",
    bottom: "16px",
    right: `${SETTINGS.uiRightOffsetPx}px`, // left of X's chat button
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

  document.body.appendChild(toastEl);

  // the whole toast is the button — click to see your saves
  toastEl.addEventListener("click", () => {
    toastClicked = true;
    openTopic(m);
    removeToast(true);
  });

  // walking away = the toast politely leaves (and waits in recall)
  window.addEventListener("scroll", onScrollAway, { capture: true, once: true });

  // and it never overstays its welcome
  toastTimer = window.setTimeout(() => removeToast(false), SETTINGS.toastLifetimeSeconds * 1000);
}

function onScrollAway() {
  removeToast(false);
}

function openTopic(m: Match) {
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
}

function removeToast(alreadyClicked: boolean) {
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = undefined;
  }
  toastEl?.remove();
  toastEl = null;

  // died UNSEEN? park it in the recall handle
  if (!alreadyClicked && !toastClicked && currentToast) {
    missed.push(currentToast);
    if (missed.length > MISSED_LIMIT) missed.shift();
    showRecallHandle();
  }
  currentToast = null;
}

// ── THE RECALL HANDLE — the second chance for busy eyes ────────
function showRecallHandle() {
  if (handleEl) {
    updateHandleBadge();
    return;
  }

  handleEl = document.createElement("div");

  // the horizontal line touching the button (the little bookmark ribbon)
  const tail = document.createElement("div");
  Object.assign(tail.style, {
    width: "26px",
    height: "2px",
    background: "#1d9bf0",
    opacity: "0.7",
  } satisfies Partial<CSSStyleDeclaration>);

  // the button itself
  const button = document.createElement("div");
  button.textContent = "📌";
  Object.assign(button.style, {
    width: "38px",
    height: "38px",
    borderRadius: "50%",
    background: "#15202b",
    border: "1px solid #1d9bf0",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "16px",
    cursor: "pointer",
    boxShadow: "0 4px 12px rgba(0,0,0,0.4)",
    position: "relative",
  } satisfies Partial<CSSStyleDeclaration>);

  // the count badge — "two things you missed"
  const badge = document.createElement("span");
  badge.className = "echomark-handle-badge";
  badge.textContent = String(missed.length);
  Object.assign(badge.style, {
    position: "absolute",
    top: "-4px",
    right: "-4px",
    background: "#1d9bf0",
    color: "white",
    fontSize: "10px",
    fontWeight: "700",
    borderRadius: "999px",
    padding: "1px 5px",
  } satisfies Partial<CSSStyleDeclaration>);
  button.appendChild(badge);

  Object.assign(handleEl.style, {
    position: "fixed",
    bottom: "16px",
    right: `${SETTINGS.uiRightOffsetPx}px`, // left of X's chat button
    zIndex: "9998",
    display: "flex",
    alignItems: "center",
  } satisfies Partial<CSSStyleDeclaration>);

  handleEl.append(tail, button);
  document.body.appendChild(handleEl);

  // clicking the handle brings the missed toasts back
  handleEl.addEventListener("click", (e) => {
    e.stopPropagation();
    showRecallList();
  });

  // the handle waits one full minute — then total silence
  handleTimer = window.setTimeout(() => {
    removeHandle();
  }, SETTINGS.recallHandleSeconds * 1000);
}

function updateHandleBadge() {
  const badge = handleEl?.querySelector(".echomark-handle-badge") as HTMLElement | null;
  if (badge && missed.length > 0) badge.textContent = String(missed.length);
}

function removeHandle() {
  if (handleTimer) {
    clearTimeout(handleTimer);
    handleTimer = undefined;
  }
  handleEl?.remove();
  handleEl = null;
  hideRecallList();
  missed = []; // the minute passed — the chance expired quietly
}

// ── THE RECALL LIST — the missed toasts, back from the dead ───
function showRecallList() {
  hideRecallList();
  if (missed.length === 0) return;

  recallEl = document.createElement("div");
  Object.assign(recallEl.style, {
    position: "fixed",
    bottom: "62px",
    right: `${SETTINGS.uiRightOffsetPx}px`, // above the handle, left of X's chat button
    zIndex: "9999",
    background: "#15202b",
    border: "1px solid #1d9bf0",
    borderRadius: "14px",
    padding: "6px",
    maxWidth: "320px",
    boxShadow: "0 6px 20px rgba(0,0,0,0.5)",
    font: "13px system-ui, sans-serif",
  } satisfies Partial<CSSStyleDeclaration>);

  for (const m of missed) {
    const row = document.createElement("div");
    Object.assign(row.style, {
      padding: "10px 12px",
      borderRadius: "10px",
      cursor: "pointer",
      color: "#e7e9ea",
      borderBottom: "1px solid #2f3336",
    } satisfies Partial<CSSStyleDeclaration>);

    const title = document.createElement("div");
    title.textContent = `📌 ${wording(m)}`;
    const why = document.createElement("div");
    why.textContent = `${whyLine(m)} · View →`;
    why.style.cssText = "margin-top:3px;color:#1d9bf0;font-size:11px;font-weight:600";

    row.append(title, why);

    // clicking a recalled item counts as a REAL click — 7-day sleep
    row.addEventListener("click", () => {
      openTopic(m);
      missed = missed.filter((x) => topicKey(x) !== topicKey(m));
      if (missed.length === 0) {
        removeHandle();
      } else {
        updateHandleBadge();
        hideRecallList();
      }
    });

    recallEl.appendChild(row);
  }

  document.body.appendChild(recallEl);

  // the list stays long enough to read, then tucks itself away
  recallTimer = window.setTimeout(() => hideRecallList(), 10000);
}

function hideRecallList() {
  if (recallTimer) {
    clearTimeout(recallTimer);
    recallTimer = undefined;
  }
  recallEl?.remove();
  recallEl = null;
}
