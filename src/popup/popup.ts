// ─────────────────────────────────────────────────────────────
// The popup — a door with two faces.
//
//   FACE 1 (first run): the ignition card. One honest button.
//   FACE 2 (every day): the dashboard. Number, topics, status.
//
// The popup's only job: answer "is it working, and is my stuff
// safe?" in under three seconds. Nothing else lives here.
// ─────────────────────────────────────────────────────────────

// 1. stamp the version on whichever face is showing
const manifest = chrome.runtime.getManifest();
for (const id of ["version-start", "version-home"]) {
  const box = document.getElementById(id);
  if (box) box.textContent = "v" + manifest.version;
}

const faceStart = document.getElementById("face-start");
const faceHome = document.getElementById("face-home");

// 2. ask the brain how big the Library is — that decides the face
chrome.runtime.sendMessage("get-library", (library: any) => {
  const count = library?.count ?? 0;

  // ── FACE 1: no library yet — show the ignition card ──
  if (count === 0) {
    if (faceStart) faceStart.style.display = "block";
    if (faceHome) faceHome.style.display = "none";

    const start = document.getElementById("start");
    start?.addEventListener("click", () => {
      // stamp the ignition so the scanning page knows to offer
      // "back to where you were" when it finishes
      chrome.storage.local.set({ echomarkIgnitionAt: Date.now() });
      // the ignition: open the saves page; EchoMark's sync pill
      // takes over from there — no other step exists
      chrome.tabs.create({ url: "https://x.com/i/bookmarks" });
      if (start) start.textContent = "Opening your saves…";
    });
    return;
  }

  // ── FACE 2: library exists — show the dashboard ──
  if (faceStart) faceStart.style.display = "none";
  if (faceHome) faceHome.style.display = "block";

  // the number + when it was last seen
  const line = document.getElementById("library-line");
  if (line) {
    const ago = library?.lastSyncAt ? timeAgo(library.lastSyncAt) : "just now";
    line.textContent = `📚 ${count} saved posts · synced ${ago}`;
  }

  // the topic chips
  chrome.runtime.sendMessage("get-topics", (topics: any[]) => {
    const chips = document.getElementById("topics");
    if (!chips) return;

    if (!topics || topics.length === 0) {
      const hint = document.createElement("div");
      hint.className = "hint";
      hint.textContent = "Save a few posts on the same subject and your topics appear here.";
      chips.appendChild(hint);
      return;
    }

    for (const topic of topics) {
      const chip = document.createElement("span");
      chip.className = "chip";
      const prefix = topic.kind === "author" ? "@" : "";
      chip.textContent = `${prefix}${topic.keyword} ×${topic.count}`;
      chips.appendChild(chip);
    }
  });
});

// 3. a tiny human clock: "2h ago" instead of a raw timestamp
function timeAgo(timestamp: number): string {
  const minutes = Math.floor((Date.now() - timestamp) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

console.log("[EchoMark] popup opened — two faces, one door.");
