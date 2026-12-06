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

// X renamed Bookmarks to "History", and the Likes tab lives on the
// SAME page at /i/history/likes — we must never save likes as
// bookmarks. This pattern matches only the real history/bookmarks
// tab. (Learned from other bookmark extensions that fought this
// battle before us.)
const BOOKMARKS_PATTERN = /^\/i\/(bookmarks(\/|$)|history\/?$)/;

// don't re-run a full scroll-session more often than this
const ONE_HOUR_MS = 60 * 60 * 1000;

let syncing = false;
let emptyPagesInARow = 0;
let capturedTotal = 0;
let lastBatchAt = 0;

// used by other content modules too
export function onBookmarksPage(): boolean {
  return BOOKMARKS_PATTERN.test(location.pathname);
}

function sleep(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms));
}

// ── ghost detector ─────────────────────────────────────────────
// When you reload the extension, any x.com tab that was already
// open keeps running the OLD script — a ghost. Ghosts can't talk
// to the extension anymore and would throw scary red errors.
// This detector lets ghosts rest in peace, quietly.
// used by other content modules too
export function stillConnected(): boolean {
  try {
    return typeof chrome !== "undefined" && !!chrome.runtime?.id;
  } catch {
    return false;
  }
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
    right: `${SETTINGS.uiRightOffsetPx}px`, // left of X's chat button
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

// ── the celebration modal (the ignition finale) ─────────────────
// Like a streak unlocked on LeetCode: the page blurs, a card sits
// dead-center (equal distance from every edge), and one button
// says Continue — click it and you're back to using X.
function showCelebration(count: number) {
  removePill();

  // the entrance: a soft fade for the blur, a gentle rise for the card
  if (!document.getElementById("echomark-modal-style")) {
    const style = document.createElement("style");
    style.id = "echomark-modal-style";
    style.textContent = `
      @keyframes echomark-fade { from { opacity: 0; } to { opacity: 1; } }
      @keyframes echomark-rise { from { transform: scale(0.95); opacity: 0; } to { transform: none; opacity: 1; } }
    `;
    document.head.appendChild(style);
  }

  // the blurred backdrop
  const backdrop = document.createElement("div");
  Object.assign(backdrop.style, {
    position: "fixed",
    inset: "0",
    zIndex: "9999",
    background: "rgba(21, 32, 43, 0.75)",
    backdropFilter: "blur(6px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    animation: "echomark-fade 0.25s ease-out",
  } satisfies Partial<CSSStyleDeclaration>);

  // the centered card
  const card = document.createElement("div");
  Object.assign(card.style, {
    background: "#15202b",
    border: "1px solid #1d9bf0",
    borderRadius: "20px",
    padding: "32px 40px",
    textAlign: "center",
    maxWidth: "340px",
    font: "14px system-ui, sans-serif",
    color: "#e7e9ea",
    boxShadow: "0 12px 40px rgba(0,0,0,0.6)",
    animation: "echomark-rise 0.3s ease-out",
  } satisfies Partial<CSSStyleDeclaration>);

  const mark = document.createElement("div");
  mark.textContent = "✓";
  Object.assign(mark.style, {
    fontSize: "34px",
    fontWeight: "800",
    color: "#1d9bf0",
    marginBottom: "8px",
  });

  const title = document.createElement("div");
  title.textContent = "You're all set.";
  Object.assign(title.style, { fontSize: "20px", fontWeight: "800" });

  const sub = document.createElement("div");
  sub.textContent = `${count} saved posts quietly organized. Go scroll — when you cross something you've saved, we'll remind you. No worries.`;
  Object.assign(sub.style, { color: "#8899a6", fontSize: "13px", marginTop: "8px", lineHeight: "1.5" });

  const button = document.createElement("div");
  button.textContent = "Continue";
  Object.assign(button.style, {
    background: "#1d9bf0",
    color: "white",
    borderRadius: "999px",
    padding: "10px 32px",
    fontWeight: "700",
    cursor: "pointer",
    width: "fit-content",
    margin: "20px auto 0",
  } satisfies Partial<CSSStyleDeclaration>);

  // Continue: the blur lifts, and you're back on your timeline
  button.addEventListener("click", () => {
    backdrop.remove();
    window.location.assign("https://x.com/home");
  });

  card.append(mark, title, sub, button);
  backdrop.appendChild(card);
  document.body.appendChild(backdrop);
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
        // heartbeat for the popup's live pulse
        try {
          chrome.runtime.sendMessage({ kind: "sync-heartbeat", running: true, count: capturedTotal });
        } catch {
          /* ghost — ignore */
        }
      });
    } catch {
      /* ghost — ignore */
    }
  }
});

// ── the scroller — learned from battle-tested X scrapers ───────
// X's page does not scroll with "window" (usually). The reliable
// way to find the REAL scroller: start from an actual tweet on the
// page and climb UP the family tree until we meet the first
// element that truly scrolls. That element is X's scroll engine.
// Only if nothing is found do we fall back to the window.
function findTheRealScroller(): HTMLElement | null {
  const tweets = document.querySelectorAll<HTMLElement>(
    'article, li div[data-testid="cellInnerDiv"], li'
  );
  if (tweets.length === 0) return null;

  // probe from a tweet in the MIDDLE of the page (avoids edge cases)
  const probe = tweets[Math.floor(tweets.length / 2)];
  let el: HTMLElement | null = probe?.parentElement ?? null;

  while (el && el !== document.body) {
    const style = window.getComputedStyle(el);
    if (style.overflowY === "auto" || style.overflowY === "scroll") {
      if (el.clientHeight > 0) return el; // found the scroll engine
    }
    el = el.parentElement;
  }
  return null; // no inner scroller — the window will do
}

function scrollDown() {
  const scroller = findTheRealScroller();
  if (scroller) {
    scroller.scrollBy({ top: 1200, behavior: "smooth" });
  } else {
    window.scrollBy({ top: 1200, behavior: "smooth" });
  }
}

// ── 2. the sync session ────────────────────────────────────────
async function syncBookmarksPage() {
  if (syncing || !onBookmarksPage()) return;
  syncing = true;
  emptyPagesInARow = 0;
  capturedTotal = 0;
  lastBatchAt = 0;
  updatePill("EchoMark: syncing your saves…");

  const which = findTheRealScroller() ? "inner scroll container" : "window";
  console.log(`[EchoMark] 🔄 sync started — scrolling X's ${which}`);
  const startedAt = Date.now();

  for (let page = 0; page < SETTINGS.syncMaxPages; page++) {
    // scroll the RIGHT thing — X reacts by sending the next page
    scrollDown();
    await sleep(SETTINGS.syncPauseMs);

    // stop: X sent two pages in a row with nothing new
    if (emptyPagesInRow() >= 2) break;
    // stop: no traffic at all for a while — the page has ended
    if (lastBatchAt > 0 && Date.now() - lastBatchAt > SETTINGS.syncPauseMs * 3) break;
    // stop: never sync forever (safety cap)
    if (Date.now() - startedAt > SETTINGS.syncMaxMinutes * 60_000) break;
    // stop: user clicked away (e.g. to the Likes tab) — never chase
    if (!onBookmarksPage()) break;
  }

  // stamp that a FULL session finished. This is the key the
  // auto-trigger checks — NOT the capture stamp. (The old bug:
  // the background stamped "synced!" on every arriving page, so
  // the auto-trigger always believed a sync just happened and
  // never started scrolling. Full sessions only, from now on.)
  try {
    chrome.storage.local.set({ echomarkLastFullSync: Date.now() });
  } catch {
    /* ghost — ignore */
  }

  if (capturedTotal === 0) {
    // a friendly cry for help instead of a fake success message
    updatePill("🤔 EchoMark: 0 captured — open F12 console, copy the EchoMark lines to your builder");
    console.log(`[EchoMark] 🏁 sync finished — captured total: ${capturedTotal}`);
    setTimeout(removePill, 10000);
    syncing = false;
    return;
  }

  // the scan worked. Was this the one-click IGNITION? (the popup
  // stamps "echomarkIgnitionAt" right before opening this tab)
  try {
    chrome.storage.local.get(["echomarkIgnitionAt"], (saved: any) => {
      const ignitedAt: number = saved.echomarkIgnitionAt ?? 0;
      const isFreshIgnition = Date.now() - ignitedAt < 10 * 60_000;

      if (isFreshIgnition) {
        // consume the flag so hourly re-syncs never show the modal
        chrome.storage.local.remove("echomarkIgnitionAt");
        console.log("[EchoMark] 🎉 ignition complete — celebrating");
        showCelebration(capturedTotal);
      } else {
        updatePill(`✅ EchoMark: ${capturedTotal} saved posts captured`);
        setTimeout(removePill, 10000);
      }
    });
  } catch {
    updatePill(`✅ EchoMark: ${capturedTotal} saved posts captured`);
    setTimeout(removePill, 10000);
  }

  console.log(`[EchoMark] 🏁 sync finished — captured total: ${capturedTotal}`);
  // final heartbeat: the live pulse in the popup goes quiet
  try {
    chrome.runtime.sendMessage({ kind: "sync-heartbeat", running: false, count: capturedTotal });
  } catch {
    /* ghost — ignore */
  }
  syncing = false;
}

function emptyPagesInRow(): number {
  return emptyPagesInARow;
}

// ── 3. x.com is a single-page app: clicking around does NOT ───
// ──    reload the page. So we check the address periodically. ─
//    A full scroll-session runs only if none finished recently.
//    (Data that arrives by itself — like X's automatic first
//    page — no longer counts as "a session happened".)
const addressWatch = setInterval(() => {
  if (!stillConnected()) {
    clearInterval(addressWatch); // ghost: rest in peace, quietly
    removePill();
    return;
  }
  if (syncing || !onBookmarksPage()) return;
  try {
    chrome.storage.local.get(["echomarkLastFullSync"], (saved: any) => {
      const lastFullSync = saved.echomarkLastFullSync ?? 0;
      // scroll-sync if no session ever finished, or it's been over an hour
      if (lastFullSync === 0 || Date.now() - lastFullSync > ONE_HOUR_MS) {
        syncBookmarksPage();
      }
    });
  } catch {
    clearInterval(addressWatch); // ghost: stop the clock
  }
}, SETTINGS.syncCheckEveryMs);
