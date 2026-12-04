// ─────────────────────────────────────────────────────────────
// The bookmarks sync — runs on x.com pages.
//
// When you open your bookmarks page:
//   1. the page hook (next world over) copies each page of
//      bookmarks that X sends
//   2. we forward it to the background brain, which stores it
//   3. we scroll the page for you (politely, slowly) so X keeps
//      sending the next page, and the next...
//   4. a small floating pill shows progress so you always know
//      what EchoMark is doing. Trust = showing your work.
// ─────────────────────────────────────────────────────────────

import { SETTINGS } from "../settings";

// X renamed the bookmarks page at least once. We know both names.
const BOOKMARK_PATHS = ["/i/bookmarks", "/i/history"];

// don't re-sync more often than this (gives X a rest)
const ONE_HOUR_MS = 60 * 60 * 1000;

let syncing = false;
let emptyPagesInARow = 0;
let capturedTotal = 0;
let lastBatchAt = 0;

function onBookmarksPage(): boolean {
  return BOOKMARK_PATHS.some((p) => location.pathname.startsWith(p));
}

function sleep(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms));
}

// ── the floating pill (our little status box) ─────────────────
let pill: HTMLDivElement | null = null;

function makePill(text: string) {
  pill = document.createElement("div");
  pill.textContent = text;
  pill.id = "echomark-pill";
  Object.assign(pill.style, {
    position: "fixed",
    bottom: "16px",
    right: "16px",
    zIndex: "9999",
    background: "#15202b",
    color: "#e7e9ea",
    border: "1px solid #1d9bf0",
    borderRadius: "12px",
    padding: "10px 14px",
    font: "13px system-ui, sans-serif",
    boxShadow: "0 4px 12px rgba(0,0,0,0.4)",
    maxWidth: "260px",
  } satisfies Partial<CSSStyleDeclaration>);
  document.body.appendChild(pill);
}

function updatePill(text: string) {
  if (!pill) makePill(text);
  else pill.textContent = text;
}

function removePill() {
  pill?.remove();
  pill = null;
}

// ── ghost detector ─────────────────────────────────────────────
// When you reload the extension, any x.com tab that was already
// open keeps running the OLD script — a ghost. Ghostes can't talk
// to the extension anymore, and calling it throws scary red
// errors. This detector lets ghosts rest in peace, quietly.
function stillConnected(): boolean {
  try {
    return typeof chrome !== "undefined" && !!chrome.runtime?.id;
  } catch {
    return false;
  }
}

// ── 1. listen for captured pages from the hook ────────────────
window.addEventListener("message", (event) => {
  const data = event.data as any;
  if (event.source !== window || data?.source !== "echomark-hook") return;

  // remember how X asks for bookmarks (a future upgrade will
  // use this to sync without opening the page at all)
  if (data.kind === "bookmarks-request") {
    try {
      chrome.runtime.sendMessage({
        kind: "bookmarks-request",
        url: data.url,
        headers: data.headers,
      });
    } catch {
      /* we're a ghost — nobody to tell */
    }
  }

  // one page of bookmarks arrived — hand it to the background brain
  if (data.kind === "bookmarks-response") {
    if (!stillConnected()) return; // ghost: rest in peace
    lastBatchAt = Date.now();
    try {
      chrome.runtime.sendMessage({ kind: "bookmarks-response", body: data.body }, (reply: any) => {
        if (chrome.runtime.lastError) return; // nobody home — ignore politely
        if (!reply) {
          console.log("[EchoMark] ⚠️ background did not answer — tell the builder");
          return;
        }
        console.log(`[EchoMark] library reply: stored=${reply.stored} total=${reply.total}`);
        capturedTotal = reply.total;
        // if nothing new came, note it — two empty pages in a row = we're done
        if (reply.stored === 0) emptyPagesInARow++;
        else emptyPagesInARow = 0;
        updatePill(`EchoMark: syncing your saves… ${capturedTotal} so far`);
      });
    } catch {
      /* ghost — ignore */
    }
  }
});

// ── the scroll fix, version 2 ─────────────────────────────────
// X's page does not scroll with "window". It scrolls inside some
// inner container — and guessing which one failed, so now we
// SEARCH the page for the biggest genuinely scrollable container,
// remember it, and scroll that.
let cachedScroller: HTMLElement | null | undefined;

function findTheRealScroller(): HTMLElement | null {
  // remember our find — the page skeleton rarely changes
  if (cachedScroller !== undefined) return cachedScroller;

  let best: HTMLElement | null = null;
  let bestHeight = 0;

  const candidates = document.querySelectorAll<HTMLElement>("main, div");
  for (const el of candidates) {
    if (el.scrollHeight <= el.clientHeight + 100) continue; // not scrollable
    const style = window.getComputedStyle(el);
    if (style.overflowY !== "auto" && style.overflowY !== "scroll") continue;
    if (el.scrollHeight > bestHeight) {
      best = el;
      bestHeight = el.scrollHeight;
    }
  }

  cachedScroller = best;
  console.log(
    best
      ? `[EchoMark] 📜 found the real scroller (${bestHeight}px tall)`
      : "[EchoMark] 📜 no inner scroller found — will use window"
  );
  return best;
}

function scrollDown() {
  const scroller = findTheRealScroller();
  if (scroller) scroller.scrollTop = scroller.scrollHeight;
  else window.scrollTo(0, document.body.scrollHeight);
}

// ── 2. scroll politely until X says "that's everything" ───────
async function syncBookmarksPage() {
  if (syncing || !onBookmarksPage()) return;
  syncing = true;
  emptyPagesInARow = 0;
  capturedTotal = 0;
  lastBatchAt = 0;
  updatePill("EchoMark: syncing your saves…");
  console.log("[EchoMark] 🔄 sync started — scrolling the page to ask X for more");
  const startedAt = Date.now();

  for (let page = 0; page < SETTINGS.syncMaxPages; page++) {
    // scroll the RIGHT thing — X reacts by sending the next page
    scrollDown();
    await sleep(SETTINGS.syncPauseMs);

    // stop: X sent two pages in a row with nothing new
    if (emptyPagesInARow >= 2) break;
    // stop: no traffic at all for a while — the page has ended
    if (lastBatchAt > 0 && Date.now() - lastBatchAt > SETTINGS.syncPauseMs * 3) break;
    // stop: never sync forever (safety cap)
    if (Date.now() - startedAt > SETTINGS.syncMaxMinutes * 60_000) break;
  }

  if (capturedTotal === 0) {
    // a friendly cry for help instead of a fake success message
    updatePill("🤔 EchoMark: 0 captured — open F12 console, copy the EchoMark lines to your builder");
  } else {
    updatePill(`✅ EchoMark: ${capturedTotal} saved posts captured`);
  }
  console.log(`[EchoMark] 🏁 sync finished — captured total: ${capturedTotal}`);
  setTimeout(removePill, 10000);
  syncing = false;
}

// ── 3. x.com is a single-page app: clicking around does NOT ───
// ──    reload the page. So we check the address periodically. ─
//    (and if we've become a ghost after an extension reload,
//     we stop the clock and leave the page alone)
const addressWatch = setInterval(() => {
  if (!stillConnected()) {
    clearInterval(addressWatch); // ghost: rest in peace, quietly
    removePill();
    return;
  }
  if (syncing || !onBookmarksPage()) return;
  try {
    chrome.storage.local.get(["echomarkLastSync"], (saved: any) => {
      const lastSync = saved.echomarkLastSync ?? 0;
      // sync if never synced, or if it's been over an hour
      if (lastSync === 0 || Date.now() - lastSync > ONE_HOUR_MS) {
        syncBookmarksPage();
      }
    });
  } catch {
    clearInterval(addressWatch); // ghost: stop the clock
  }
}, SETTINGS.syncCheckEveryMs);
