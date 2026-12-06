// ─────────────────────────────────────────────────────────────
// THE TOAST — EchoMark's voice, designed after the best
// notification anatomy on the internet (Sonner, the toast library
// behind shadcn/ui and thousands of products).
//
//   • ONE labeled action button — "Go to posts →" — the only
//     thing that navigates. Never a mystery destination again.
//   • ✕ close icon — seen and rejected: goes quiet, no parking.
//   • Click ANYWHERE else (toast body or page) — the toast
//     collapses back into the 📌 recall handle, its place.
//   • Slide-in animation, silent always, 8-second lifetime.
//
// Frequency lives in src/settings.ts (TESTING MODE right now —
// maximum frequency while we test; polite numbers return at 1.0).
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
// topic → how many times it has spoken this session (tunable:
// launch = 1 per topic, testing = unlimited)
let toastedCounts = new Map<string, number>();
let toastsThisSession = 0;
let lastToastShownAt = 0;

let toastEl: HTMLDivElement | null = null;
let toastTimer: number | undefined;
let toastClicked = false;
let currentToast: Match | null = null;
let outsideListener: ((e: MouseEvent) => void) | null = null;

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
  if (toastsThisSession >= SETTINGS.maxToastsPerSession) {
    console.log("[EchoMark] 🔇 session toast cap reached — quiet by design");
    return;
  }
  if (Date.now() - lastToastShownAt < SETTINGS.minGapBetweenToastsMinutes * 60_000) return;

  // first match whose topic hasn't said enough this session
  const top = matches.find(
    (m) => (toastedCounts.get(topicKey(m)) ?? 0) < SETTINGS.toastsPerTopicPerSession
  );
  if (!top) {
    // never silent again — the console always explains a skip
    console.log(
      `[EchoMark] 🔇 topic "${matches[0].keyword}" already spoke ${SETTINGS.toastsPerTopicPerSession}× this session — quiet by design (see settings)`
    );
    return;
  }

  // ask the brain: is this topic sleeping? (gate 5)
  try {
    chrome.runtime.sendMessage(
      { kind: "toast-request", topic: top.keyword, kindOf: top.kind },
      (reply: any) => {
        if (chrome.runtime.lastError || !reply?.allowed) {
          console.log(`[EchoMark] 🔇 brain declined: ${reply?.reason ?? chrome.runtime.lastError?.message}`);
          return;
        }
        const key = topicKey(top);
        toastedCounts.set(key, (toastedCounts.get(key) ?? 0) + 1);
        toastsThisSession++;
        lastToastShownAt = Date.now();
        showToast(top);
      }
    );
  } catch {
    /* ghost — ignore */
  }
}

// ── the slide-in animation (injected once, kept tiny) ──────────
function ensureStyles() {
  if (document.getElementById("echomark-toast-style")) return;
  const style = document.createElement("style");
  style.id = "echomark-toast-style";
  style.textContent = `
    @keyframes echomark-enter {
      from { transform: translateX(28px); opacity: 0; }
      to   { transform: none;           opacity: 1; }
    }
    #echomark-toast { animation: echomark-enter 0.25s ease-out; }
  `;
  document.head.appendChild(style);
}

// ── the voice itself — Sonner anatomy ──────────────────────────
function showToast(m: Match) {
  removeToast(false); // one voice at a time
  ensureStyles();

  toastClicked = false;
  currentToast = m;

  toastEl = document.createElement("div");
  toastEl.id = "echomark-toast";

  // row 1: the message (left) + the ✕ (right)
  const top = document.createElement("div");
  Object.assign(top.style, {
    display: "flex",
    alignItems: "flex-start",
    gap: "10px",
  } satisfies Partial<CSSStyleDeclaration>);

  const message = document.createElement("span");
  message.textContent = `📌 ${wording(m)}`;
  Object.assign(message.style, { flex: "1" } satisfies Partial<CSSStyleDeclaration>);

  // ✕ — seen and rejected. Quiet good-bye, no parking.
  const close = document.createElement("div");
  close.textContent = "✕";
  Object.assign(close.style, {
    color: "#8899a6",
    fontSize: "13px",
    fontWeight: "700",
    cursor: "pointer",
    padding: "2px 6px",
    borderRadius: "6px",
    userSelect: "none",
  } satisfies Partial<CSSStyleDeclaration>);
  close.addEventListener("click", (e) => {
    e.stopPropagation();
    removeToast(true); // rejected — don't park in recall
  });
  close.addEventListener("mouseenter", () => (close.style.color = "#e7e9ea"));
  close.addEventListener("mouseleave", () => (close.style.color = "#8899a6"));

  top.append(message, close);

  // row 2: the honest "why"
  const why = document.createElement("div");
  why.textContent = whyLine(m);
  Object.assign(why.style, {
    marginTop: "4px",
    color: "#8899a6",
    fontSize: "11px",
  } satisfies Partial<CSSStyleDeclaration>);

  // row 3: the ONE labeled action — the only thing that navigates
  const actionRow = document.createElement("div");
  Object.assign(actionRow.style, {
    display: "flex",
    justifyContent: "flex-end",
    marginTop: "10px",
  } satisfies Partial<CSSStyleDeclaration>);

  const action = document.createElement("div");
  action.textContent = "Go to posts →";
  Object.assign(action.style, {
    background: "#1d9bf0",
    color: "white",
    borderRadius: "999px",
    padding: "6px 16px",
    fontSize: "12px",
    fontWeight: "700",
    cursor: "pointer",
    whiteSpace: "nowrap",
    boxShadow: "0 2px 8px rgba(29, 155, 240, 0.4)",
  } satisfies Partial<CSSStyleDeclaration>);
  action.addEventListener("click", (e) => {
    e.stopPropagation();
    toastClicked = true; // the reminder worked — no parking
    openTopic(m);
    removeToast(true);
  });

  actionRow.append(action);
  toastEl.append(top, why, actionRow);

  Object.assign(toastEl.style, {
    position: "fixed",
    bottom: "16px",
    right: `${SETTINGS.uiRightOffsetPx}px`, // left of X's chat button
    zIndex: "9999",
    background: "#15202b",
    color: "#e7e9ea",
    border: "1px solid #1d9bf0",
    borderRadius: "14px",
    padding: "12px 14px",
    font: "14px system-ui, sans-serif",
    boxShadow: "0 6px 20px rgba(0,0,0,0.5)",
    maxWidth: "300px",
    cursor: "default",
  } satisfies Partial<CSSStyleDeclaration>);

  document.body.appendChild(toastEl);

  // click anywhere on the toast body (outside the buttons) —
  // collapse back into the recall handle
  toastEl.addEventListener("click", () => removeToast(false));

  // click anywhere on the PAGE outside the toast — same collapse
  outsideListener = (e: MouseEvent) => {
    if (toastEl && e.target instanceof Node && !toastEl.contains(e.target)) {
      removeToast(false);
    }
  };
  document.addEventListener("mousedown", outsideListener, true);

  // walking away (scrolling) also collapses it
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

function removeToast(alreadyHandled: boolean) {
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = undefined;
  }
  if (outsideListener) {
    document.removeEventListener("mousedown", outsideListener, true);
    outsideListener = null;
  }
  toastEl?.remove();
  toastEl = null;

  // collapsed without being handled? park it in the recall handle
  if (!alreadyHandled && !toastClicked && currentToast) {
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

  // the button itself — a pure circle, as designed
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
  } satisfies Partial<CSSStyleDeclaration>);

  handleEl.append(button);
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
let recallOutside: ((e: MouseEvent) => void) | null = null;

function showRecallList() {
  hideRecallList();
  if (missed.length === 0) return;

  recallEl = document.createElement("div");
  Object.assign(recallEl.style, {
    position: "fixed",
    bottom: "62px",
    right: `${SETTINGS.uiRightOffsetPx}px`, // above the handle
    zIndex: "9999",
    background: "#15202b",
    border: "1px solid #1d9bf0",
    borderRadius: "14px",
    padding: "6px",
    maxWidth: "320px",
    boxShadow: "0 6px 20px rgba(0,0,0,0.5)",
    font: "13px system-ui, sans-serif",
  } satisfies Partial<CSSStyleDeclaration>);

  // the ✕ — minimizes the list instantly (screen-share safe)
  const close = document.createElement("div");
  close.textContent = "✕";
  Object.assign(close.style, {
    position: "absolute",
    top: "4px",
    right: "4px",
    color: "#8899a6",
    fontSize: "12px",
    fontWeight: "700",
    cursor: "pointer",
    padding: "6px 10px",
    borderRadius: "6px",
    userSelect: "none",
    zIndex: "1",
  } satisfies Partial<CSSStyleDeclaration>);
  close.addEventListener("click", (e) => {
    e.stopPropagation();
    hideRecallList(); // minimize back into the handle — nothing lost
  });
  close.addEventListener("mouseenter", () => (close.style.color = "#e7e9ea"));
  close.addEventListener("mouseleave", () => (close.style.color = "#8899a6"));
  recallEl.appendChild(close);

  for (const m of missed) {
    const row = document.createElement("div");
    Object.assign(row.style, {
      padding: "10px 36px 10px 12px", // right padding leaves the ✕ its space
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

    // clicking a recalled item counts as a REAL click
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

  // clicking ANYWHERE outside (the page, the handle's other parts,
  // anything) also minimizes the list — the ✕ is never the only way
  recallOutside = (e: MouseEvent) => {
    const target = e.target as Node | null;
    if (!recallEl || !target) return;
    if (!recallEl.contains(target) && !(handleEl?.contains(target) ?? false)) {
      hideRecallList();
    }
  };
  document.addEventListener("mousedown", recallOutside, true);

  // the list stays long enough to read, then tucks itself away
  recallTimer = window.setTimeout(() => hideRecallList(), 10000);
}

function hideRecallList() {
  if (recallTimer) {
    clearTimeout(recallTimer);
    recallTimer = undefined;
  }
  if (recallOutside) {
    document.removeEventListener("mousedown", recallOutside, true);
    recallOutside = null;
  }
  recallEl?.remove();
  recallEl = null;
}
