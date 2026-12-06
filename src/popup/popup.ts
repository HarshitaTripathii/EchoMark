// ─────────────────────────────────────────────────────────────
// The popup — a door with two faces.
//
//   FACE 1 (first run): the ignition card. One honest button.
//   FACE 2 (every day): the dashboard. Number, live pulse,
//                        real topics. No theory, no jargon.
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
      // stamp the ignition so the scanning page knows to celebrate
      chrome.storage.local.set({ echomarkIgnitionAt: Date.now() });

      // SAME-TAB navigation: if you're already on X, we don't open
      // a new tab — this tab walks to your saves, scans, then
      // walks you home. (Only if you're NOT on X do we open one.)
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs[0];
        const onX = tab?.url?.includes("x.com") || tab?.url?.includes("twitter.com");
        if (onX && tab?.id !== undefined) {
          chrome.tabs.update(tab.id, { url: "https://x.com/i/bookmarks" });
        } else {
          chrome.tabs.create({ url: "https://x.com/i/bookmarks" });
        }
      });

      if (start) {
        start.innerHTML = '<span class="spinner"></span>Opening your saves…';
        start.classList.add("loading");
      }
    });
    return;
  }

  // ── FACE 2: library exists — show the dashboard ──
  if (faceStart) faceStart.style.display = "none";
  if (faceHome) faceHome.style.display = "block";

  // the number (no stale timestamps — the live pulse covers "now")
  const line = document.getElementById("library-line");
  if (line) line.textContent = `📚 ${count} saved posts`;

  // the real topic chips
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

  // the live sync line: a proper processing spinner while running,
  // a visible "done" transition the moment it finishes, then quiet.
  let syncWasRunning = false;
  setInterval(() => {
    chrome.runtime.sendMessage("get-sync-status", (live: any) => {
      const pulse = document.getElementById("sync-live");
      if (!pulse || chrome.runtime.lastError) return;

      if (live?.running) {
        syncWasRunning = true;
        pulse.style.display = "flex";
        pulse.textContent = "";
        const spinner = document.createElement("span");
        spinner.className = "spinner";
        pulse.append(spinner, document.createTextNode(`Syncing — ${live.count} posts…`));
      } else if (syncWasRunning) {
        // the transition: running → done. Show it, then fade to quiet.
        syncWasRunning = false;
        pulse.style.display = "block";
        pulse.textContent = "✓ Up to date";
        setTimeout(() => {
          pulse.style.display = "none";
        }, 2000);
      } else {
        pulse.style.display = "none";
      }
    });
  }, 1000);
});

console.log("[EchoMark] popup opened — two faces, one door.");
