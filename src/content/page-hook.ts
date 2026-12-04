// ─────────────────────────────────────────────────────────────
// THE PAGE HOOK — runs INSIDE the x.com page itself (MAIN world).
//
// It quietly listens to the page's own network traffic. When X
// delivers bookmark data to the page, we copy it for EchoMark.
//
// Rules it lives by:
//   • only looks at X's own internal API calls (/i/api/)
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

  // X's internal calls look like:
  //   https://x.com/i/api/graphql/<hash>/Bookmarks?variables=...
  // This digs out the readable name ("Bookmarks").
  function operationName(url: string): string {
    const match = url.match(/\/graphql\/[^/]+\/([A-Za-z0-9_]+)/);
    return match ? match[1] : "";
  }

  // X renamed "Bookmarks" to "History" in the visible UI, and the
  // invisible calls may use either name. We listen for BOTH,
  // case-blind. If X renames it again, the debug list (below)
  // will tell us the new name within one page load.
  function interestingUrl(url: string): boolean {
    if (!url.includes("/i/api/")) return false; // only X's own API
    const name = operationName(url).toLowerCase();
    return name.includes("bookmark") || name.includes("history");
  }

  // ── DEBUG EARS ─────────────────────────────────────────────
  // Every unique X call gets logged ONCE to the console. This is
  // how we discover X's current names. Harmless: local console only.
  const seen = new Set<string>();
  function noteSeen(url: string) {
    if (!url.includes("/i/api/")) return;
    const name = operationName(url);
    if (!name || seen.has(name)) return;
    seen.add(name);
    console.log(`[EchoMark] 🔍 saw X call: ${name}`);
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
        noteSeen(url);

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
            .then((body) => {
              console.log(`[EchoMark] 🎣 captured (fetch): ${operationName(url)}`);
              tellExtension({ kind: "bookmarks-response", body });
            })
            .catch((err: any) => {
              console.log("[EchoMark] response read failed:", err?.message);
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
    if (typeof url === "string") {
      noteSeen(url);
      if (interestingUrl(url)) {
        this.addEventListener("load", () => {
          try {
            // careful: if X set responseType to "json", reading
            // responseText throws — so we read .response instead
            let body: any = null;
            if (this.responseType === "json") body = this.response;
            else body = JSON.parse(this.responseText);

            console.log(`[EchoMark] 🎣 captured (XHR): ${operationName(url)}`);
            tellExtension({ kind: "bookmarks-response", body });
          } catch (err: any) {
            console.log("[EchoMark] XHR body read failed:", err?.message);
          }
        });
      }
    }
    return realOpen.apply(this, arguments as any);
  };

  console.log("[EchoMark] 🎣 page hook is listening (ears on)");
})();
