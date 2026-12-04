// ─────────────────────────────────────────────────────────────
// The popup — runs when you click the EchoMark icon.
// Milestone 1 job: show the version + honest status.
// That's all. Small steps, always working.
// ─────────────────────────────────────────────────────────────

// 1. Show our version number (from manifest.json)
const manifest = chrome.runtime.getManifest();
const versionBox = document.getElementById("version");
if (versionBox) versionBox.textContent = "v" + manifest.version;

// 2. Ask the background brain how big the Library is.
chrome.runtime.sendMessage("get-library", (library: any) => {
  const statusBox = document.getElementById("library-status");
  const hintBox = document.getElementById("library-hint");
  if (!statusBox) return;

  if (!library || typeof library.count !== "number") {
    statusBox.textContent = "Library is empty. Build it below ↓";
    return;
  }

  statusBox.textContent =
    library.count === 0
      ? "Library is empty. Build it below ↓"
      : `Built. ${library.count} saved posts found.`;

  if (hintBox && library.lastSyncAt) {
    const when = new Date(library.lastSyncAt).toLocaleString();
    hintBox.textContent = `Last synced: ${when}`;
  }
});

// 3. "Build my Library now" → opens your bookmarks page.
//    EchoMark takes over from there: it scrolls, captures and
//    counts — you'll see a small progress pill on the page.
const syncButton = document.getElementById("sync-now");
syncButton?.addEventListener("click", () => {
  chrome.tabs.create({ url: "https://x.com/i/bookmarks" });
});

console.log("[EchoMark] popup opened — Milestone 2 is alive.");
