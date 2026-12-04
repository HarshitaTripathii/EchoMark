// ─────────────────────────────────────────────────────────────
// The popup — runs when you click the EchoMark icon.
// Milestone 1 job: show the version + honest status.
// That's all. Small steps, always working.
// ─────────────────────────────────────────────────────────────

// 1. Show our version number (from manifest.json)
const manifest = chrome.runtime.getManifest();
const versionBox = document.getElementById("version");
if (versionBox) versionBox.textContent = "v" + manifest.version;

// 2. Check if the Library is built yet.
//    (Milestone 2 will create "echomarkLibrary" in storage.
//     Until then, we honestly say: not built yet.)
chrome.storage.local.get(["echomarkLibrary"], (saved) => {
  const library = saved.echomarkLibrary as { count?: number } | undefined;
  const statusBox = document.getElementById("library-status");
  if (statusBox) {
    if (library && typeof library.count === "number") {
      statusBox.textContent = `Built. ${library.count} saved posts found.`;
    } else {
      statusBox.textContent = "Not built yet — arrives in Milestone 2.";
    }
  }
});

console.log("[EchoMark] popup opened — Milestone 1 is alive.");
