import { defineConfig } from "wxt";

export default defineConfig({
  srcDir: "src",
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: "EchoMark",
    short_name: "EchoMark",
    description:
      "While you scroll X, EchoMark quietly notices the topics you're reading and shows you what you already saved about them. Local, private, calm.",
    version: "1.4.0",
    permissions: ["storage", "offscreen", "tabs"],
    host_permissions: ["https://x.com/*", "https://twitter.com/*"],
    icons: {
      16: "/icons/icon-16.png",
      32: "/icons/icon-32.png",
      48: "/icons/icon-48.png",
      128: "/icons/icon-128.png",
    },
    action: {
      default_title: "EchoMark",
      default_icon: {
        16: "/icons/icon-16.png",
        32: "/icons/icon-32.png",
        48: "/icons/icon-48.png",
        128: "/icons/icon-128.png",
      },
    },
    content_security_policy: {
      extension_pages:
        "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'",
    },
  },
});
