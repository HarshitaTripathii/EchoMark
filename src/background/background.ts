// ─────────────────────────────────────────────────────────────
// The background brain (service worker).
// It never shows anything on screen. It runs quietly,
// coordinates the other parts, and remembers things.
//
// Milestone 1 job:
//   1. say hello when the extension is installed
//   2. save the tuning panel (settings) into storage
// ─────────────────────────────────────────────────────────────

import { SETTINGS } from "../settings";

chrome.runtime.onInstalled.addListener((details) => {
  const reason = details.reason; // "install" or "update"
  const version = chrome.runtime.getManifest().version;
  console.log(`[EchoMark] ${reason === "install" ? "Installed" : "Updated"}! v${version}`);

  // Save the tuning panel numbers so every part of EchoMark
  // (popup, watcher, decider) can read them any time.
  chrome.storage.local.set({ echomarkSettings: SETTINGS }, () => {
    console.log("[EchoMark] Default settings saved:", SETTINGS);
  });
});

// A tiny "post office": any part of EchoMark can ask for the
// settings by sending the message "get-settings".
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message === "get-settings") {
    chrome.storage.local.get(["echomarkSettings"], (saved) => {
      sendResponse(saved.echomarkSettings ?? SETTINGS);
    });
    return true; // "I will answer later" (async reply)
  }
});
