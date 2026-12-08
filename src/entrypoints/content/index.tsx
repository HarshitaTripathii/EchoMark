import { createRoot } from "react-dom/client";
import { StrictMode } from "react";
import overlayCss from "@/content/overlay.css?inline";
import {
  cancelBookmarksSync,
  setupBookmarksSync,
} from "@/content/bookmarks-sync";
import { setupReadingWatcher } from "@/content/reading-watcher";
import { Overlay } from "@/content/Overlay";
import { refreshInbox } from "@/content/inbox-store";
import { resetAfterClear as resetToastAfterClear } from "@/content/toast-store";
import { resetAfterClear as resetSyncAfterClear } from "@/content/sync-store";
import { browser } from "wxt/browser";
import { getSettings } from "@/lib/storage";
import { defineContentScript } from "wxt/utils/define-content-script";

export default defineContentScript({
  matches: ["https://x.com/*", "https://twitter.com/*"],
  runAt: "document_idle",

  main(ctx) {
    const host = document.createElement("div");
    host.id = "echomark-root";
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = overlayCss;
    const mountPoint = document.createElement("div");
    shadow.append(style, mountPoint);
    document.documentElement.append(host);

    const applyRightOffset = () => {
      getSettings()
        .then((settings) => {
          host.style.setProperty(
            "--echo-right",
            `${settings.uiRightOffsetPx}px`,
          );
        })
        .catch(() => {});
    };
    const onStorageChanged = (
      changes: Record<string, unknown>,
      area: string,
    ) => {
      if (area !== "local") return;
      if (changes.echomarkSettings) applyRightOffset();
      if (changes.echomarkClearAt) {
        cancelBookmarksSync();
        resetSyncAfterClear();
        resetToastAfterClear();
        void refreshInbox();
      }
    };
    applyRightOffset();
    browser.storage.onChanged.addListener(onStorageChanged);

    const root = createRoot(mountPoint);
    root.render(
      <StrictMode>
        <Overlay />
      </StrictMode>,
    );

    ctx.onInvalidated(() => {
      browser.storage.onChanged.removeListener(onStorageChanged);
      root.unmount();
      host.remove();
    });

    setupBookmarksSync(ctx);
    setupReadingWatcher(ctx);
  },
});
