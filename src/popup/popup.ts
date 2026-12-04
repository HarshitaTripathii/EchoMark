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

// 4. Ask the Brain for our topics (Milestone 3).
chrome.runtime.sendMessage("get-topics", (topics: any[]) => {
  const chips = document.getElementById("topics");
  if (!chips) return;

  if (!topics || topics.length === 0) {
    chips.innerHTML = '<div class="hint">No big topics yet — saves a few posts on the same subject.</div>';
    return;
  }

  chips.innerHTML = "";
  for (const topic of topics) {
    const chip = document.createElement("span");
    chip.className = "chip";
    const prefix = topic.kind === "author" ? "@" : "";
    chip.textContent = `${prefix}${topic.keyword} ×${topic.count}`;
    chips.appendChild(chip);
  }
});

console.log("[EchoMark] popup opened — Milestone 3 is alive.");
