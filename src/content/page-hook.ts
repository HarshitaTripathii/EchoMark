// ─────────────────────────────────────────────────────────────
// THE PAGE HOOK — runs INSIDE the x.com page itself (MAIN world).
//
// It quietly listens to the page's own network traffic. When X
// delivers bookmark data to the page, we copy it for EchoMark.
//
// Rules it lives by:
//   • only looks at traffic containing the word "Bookmarks"
//   • never modifies anything, never blocks anything
//   • never sends anything anywhere except to EchoMark's own
//     content script, one tab over.
//
// This file has NO imports on purpose — it must survive alone
// inside the page's world.
// ─────────────────────────────────────────────────────────────

(function () {
  const TAG = "__echomark_hooked__";
  if ((window as any)[TAG]) return; // don't hook twice
  (window as any)[TAG] = true;

  // the only way we speak: postMessage to the next world over
  function tellExtension(event: Record<string, unknown>) {
    window.postMessage({ source: "echomark-hook", ...event }, "*");
  }

  function interestingUrl(url: string): boolean {
    return url.includes("Bookmarks");
  }

  // keep only the headers we might need later for re-asking X politely
  function pickHeaders(h: any): Record<string, string> {
    const wanted = ["authorization", "x-csrf-token", "content-type"];
    const out: Record<string, string> = {};
    try {
      if (h && typeof h.forEach === "function") {
        h.forEach((value: string, key: string) => {
          if (wanted.includes(key.toLowerCase())) out[key] = value;
        });
      } else if (h) {
        for (const key of Object.keys(h)) {
          if (wanted.includes(key.toLowerCase())) out[key] = h[key];
        }
      }
    } catch {
      /* headers came in a shape we don't know — skip them */
    }
    return out;
  }

  // ── wrap fetch ────────────────────────────────────────────
  const realFetch = window.fetch;

  // (the "as any" is just TypeScript paperwork — our wrapper behaves
  //  exactly like the real fetch, plus one quiet listener)
  (window as any).fetch = function (input: any, init: any = {}) {
    return realFetch.call(window, input, init).then((response: Response) => {
      try {
        const url = typeof input === "string" ? input : input?.url ?? "";
        if (interestingUrl(url)) {
          // remember HOW X asked, so a future upgrade can re-ask directly
          tellExtension({
            kind: "bookmarks-request",
            url,
            headers: pickHeaders(init.headers),
          });

          // copy the bookmark data and hand it to EchoMark
          const copy = response.clone();
          copy
            .json()
            .then((body) => tellExtension({ kind: "bookmarks-response", body }))
            .catch(() => {
              /* not JSON — ignore */
            });
        }
      } catch {
        /* never break the page */
      }
      return response;
    });
  };

  // ── wrap XMLHttpRequest too (older code paths) ────────────
  const realOpen = XMLHttpRequest.prototype.open;

  XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, method: string, url: string) {
    if (typeof url === "string" && interestingUrl(url)) {
      this.addEventListener("load", () => {
        try {
          const body = JSON.parse(this.responseText);
          tellExtension({ kind: "bookmarks-response", body });
        } catch {
          /* not JSON — ignore */
        }
      });
    }
    return realOpen.apply(this, arguments as any);
  };

  console.log("[EchoMark] 🎣 page hook is listening for bookmark traffic");
})();
