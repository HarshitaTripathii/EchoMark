import { defineContentScript } from "wxt/utils/define-content-script";

export default defineContentScript({
  matches: ["https://x.com/*", "https://twitter.com/*"],
  runAt: "document_start",
  world: "MAIN",

  main() {
    const tag = "__echomark_hooked__";
    if ((window as any)[tag]) return;
    (window as any)[tag] = true;

    function tellExtension(event: Record<string, unknown>) {
      window.postMessage({ source: "echomark-hook", ...event }, "*");
    }

    function operationName(url: string): string {
      const match = url.match(/\/graphql\/[^/]+\/([A-Za-z0-9_]+)/);
      return match?.[1] ?? "";
    }

    function interestingUrl(url: string): boolean {
      if (!url.includes("/i/api/")) return false;
      const name = operationName(url).toLowerCase();
      return name.includes("bookmark") || name.includes("history");
    }

    function pickHeaders(headers: any): Record<string, string> {
      const wanted = ["authorization", "x-csrf-token", "content-type"];
      const out: Record<string, string> = {};
      try {
        if (headers && typeof headers.forEach === "function") {
          headers.forEach((value: string, key: string) => {
            if (wanted.includes(key.toLowerCase())) out[key] = value;
          });
        } else if (headers) {
          for (const key of Object.keys(headers)) {
            if (wanted.includes(key.toLowerCase())) out[key] = headers[key];
          }
        }
      } catch {
        // Unknown header shape; the request itself still flows through.
      }
      return out;
    }

    const realFetch = window.fetch;
    (window as any).fetch = function (input: any, init: any = {}) {
      return realFetch.call(window, input, init).then((response: Response) => {
        try {
          const url = typeof input === "string" ? input : input?.url ?? "";
          if (interestingUrl(url)) {
            tellExtension({
              kind: "bookmarks-request",
              url,
              headers: pickHeaders(init.headers),
            });
            response
              .clone()
              .json()
              .then((body) => {
                tellExtension({ kind: "bookmarks-response", body });
              })
              .catch(() => {});
          }
        } catch {
          // Never break the page.
        }
        return response;
      });
    };

    const realOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (
      this: XMLHttpRequest,
      method: string,
      url: string,
    ) {
      if (typeof url === "string" && interestingUrl(url)) {
        this.addEventListener("load", () => {
          try {
            const body =
              this.responseType === "json"
                ? this.response
                : JSON.parse(this.responseText);
            tellExtension({ kind: "bookmarks-response", body });
          } catch {
            // Unreadable body; skip this page.
          }
        });
      }
      return realOpen.apply(this, arguments as any);
    };
  },
});
