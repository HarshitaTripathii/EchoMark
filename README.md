# EchoMark

Your saves echo back. EchoMark is a Chrome extension for X that quietly notices
the topics you read and reminds you about the posts you already saved.

Built with **WXT + React + [ui-sdk](https://ui-sdk.dev)**.

## What it does

1. You open X bookmarks once. EchoMark captures the pages X already loads and
   stores them locally in IndexedDB.
2. It groups saves into broad everyday topics — Sports, Movies & TV,
   Relationships, Food & Cooking, Tech & Programming, and more — using a
   134-name concept catalog and a local MiniLM embedding model. Saves that do
   not fit a known topic are clustered by meaning and shared words, with a
   safe **Other** fallback.
3. While you scroll, it waits for a real reading pause. If the post in front of
   you matches a topic you saved, it shows one small reminder: **“Saved post:
   AWS & Cloud”**, a **View post** link, and a close.
4. If you do not act on it, it waits in the **Inbox** for **24 hours**. The
   Inbox is the only floating surface on X and hides when empty. Your classified
   topics live in the popup's **Topics** tab; clicking a topic shows its saved
   posts, and each post opens directly on X in the same tab.

Everything stays in your browser. There is no server, no account, and no
analytics.

## Stack

| Layer | Choice |
| --- | --- |
| Extension framework | [WXT](https://wxt.dev) (MV3, Vite) |
| UI | React 19 |
| Interactive components | [`@ui-sdk/react`](https://ui-sdk.dev) (Button, Accordion, Switch, SegmentedControl, Input, AlertDialog, Toast) |
| Local database | Dexie / IndexedDB |
| Meaning model | `@huggingface/transformers` running MiniLM in an offscreen document |
| Topic catalog | `public/concepts.json` — 134 everyday topics in 24 broad groups |
| Tests | Vitest + Testing Library, Playwright with the real built extension |

## Quick start

```bash
bun install
bun run dev        # WXT dev mode
bun run build      # production build -> .output/chrome-mv3
bun run zip        # packaged zip
```

Load `.output/chrome-mv3` in `chrome://extensions` (Developer mode → Load
unpacked).

The meaning road needs the local model. Fetch it once:

```bash
bun run vendor     # downloads transformers.js, ORT wasm, and MiniLM (~65 MB)
```

Then build. Without the vendored model, EchoMark still loads and degrades
gracefully: the offscreen room reports the failure, and matching falls back to
the family dictionary and exact words. The E2E suite runs without the model and
asserts that degradation path.

## Verification

One command is the contract:

```bash
bun run verify
```

It runs, in order:

1. `tsc --noEmit` — types, including tests and scripts.
2. `vitest run` — pure brain logic, parsing, settings, UI behavior, and a
   ui-sdk **agent test** proving every popup control is named and operable.
3. `wxt build` — the real extension bundle.
4. `playwright test` — launches Chromium with the built extension and verifies:
   - first-run popup and dashboard;
   - Topics and saved-post browsing in the popup;
   - settings persistence and the clear-library confirmation;
   - the first-scan primary action;
   - bookmark capture through the MAIN-world page hook;
   - the one-line toast, the View post link, the 24-hour Inbox, and explicit
     dismissal;
   - the first-sync celebration dialog, including focus, Escape, and starting
     the scroll;
   - Clear Everything cancelling the sync, hiding the celebration/toast, and
     not restarting auto-scroll;
   - the sync pill and Inbox handler never overlapping;
   - the local MiniLM path when `bun run vendor` has been run: saves get
     embeddings, a topic appears, and a related post matches by meaning. The
     test skips when the model files are absent.

No AI model is required. Offscreen embedding failure is part of the tested path.

Useful subsets:

```bash
bun run compile
bun run test
bun run build
bun run test:e2e
```

CI runs the same `bun run verify` in
[`.github/workflows/verify.yml`](.github/workflows/verify.yml).

## Project map

```
src/
  entrypoints/
    background.ts          service worker bootstrap
    content/index.tsx      in-page React overlay (toast, Inbox, sync, celebration)
    page-hook.content.ts   MAIN-world fetch/XHR listener for X bookmark pages
    offscreen/             typed offscreen AI room (MiniLM)
    popup/                 primary UI: scan, library, topics, settings
  background/
    index.ts               message handlers, waterfall, toast gates
    offscreen.ts           AI room bridge + embedding backfill
  content/
    bookmarks-sync.ts      politely scrolls bookmarks and reports progress
    reading-watcher.ts     detects a reading pause on the centered post
    toast-store.ts         calm one-at-a-time toast voice
    missed-store.ts        twenty-four-hour Inbox notifications
    overlay.css            isolated shadow-root styles
  lib/
    matcher.ts             pure three-road waterfall (tests)
    topics.ts              pure meaning clustering + naming (tests)
    parse.ts               bookmark JSON map + metal detector (tests)
    settings.ts            all tuning numbers and frequency presets
    messages.ts            typed message protocol
  assets/global.css        design tokens + shared UI styles
public/
  offscreen/               vendored model engines (from bun run vendor)
  concepts.json            editable concept catalog
  families.json            editable word-family dictionary
tests/
  unit/                    Vitest + Testing Library + agent bridge
  e2e/                     Playwright + seeded real extension
```

## How reminders work
- Only after a real reading pause (5s default; Settings: 3/5/8).
- One toast at a time. Balanced spaces different topics by 3 minutes.
- One reminder per topic per cooldown: 24 hours if ignored, 7 days if opened.
- No hard daily cap. If many topics genuinely appear, each can speak once; the
  pin remembers everything that did not get a toast.
- The toast is one line: **“Saved post: AWS & Cloud”** with a small **View
  post** link and a close. The link opens the saved tweet directly on X.
- The floating **Inbox** appears only when a notification was missed. It lasts
  **24 hours**, then disappears. When it is empty, the handler hides completely.
- Topic browsing lives in the popup's **Topics** tab. Clicking a topic shows its
  saved posts; clicking a post opens it on X in the same tab.
- No separate EchoMark page or tab is opened.
- **Clear library** stops any scan that is running, dismisses the celebration or
  visible reminder, clears the pin, and returns the popup to first-run. It does
  not restart auto-scroll; a new scan starts only when you press **Scan my saved
  posts** again.

## Design rules

- The primary action owns the top of the popup. First run: **Scan my saved
  posts**. After that: the library count and topics.
- Everything secondary lives in the collapsed **Settings** panel. No dashboard
  clutter.
- No decorative eyebrow labels, no tiny all-caps tracking, no gradient buttons.
- One accent (amber) for the action that matters; everything else is quiet.
- All interactive widgets come from ui-sdk so keyboard, focus, ARIA, and agent
  access are not hand-rolled.
- Never show internal matching language (meaning percentage, family/word road,
  strategy). The toast is one line and one small action; the floating handler
  holds the 24-hour Inbox, and the popup holds the topic library.
- Reduced motion is respected; every control has a visible focus ring.

## Privacy

- Permissions: `storage`, `offscreen`, and `tabs` (to open saved posts on X and
  the bookmarks tab).
- Host access: `x.com` and `twitter.com` only.
- The model runs locally in an offscreen document. Nothing is uploaded.
- Saved posts live in IndexedDB under the extension origin.

## Tuning

All behavioral numbers live in [`src/lib/settings.ts`](src/lib/settings.ts).
The three user-facing presets (Rare / Balanced / Often) map to session caps and
gaps there.

The concept catalog ([`public/concepts.json`](public/concepts.json)) and family
dictionary ([`public/families.json`](public/families.json)) are editable. Rebuild
and reload after changing them.

## Skills used

Installed from [skills.sh](https://skills.sh) with the `find-skills` skill:

```bash
npx skills add vercel-labs/skills --skill find-skills -g -a opencode -y
npx skills add anthropics/skills --skill frontend-design -g -a opencode -y
npx skills add emilkowalski/skills --skill emil-design-eng -g -a opencode -y
npx skills add vercel-labs/ui --skill ui-sdk -g -a opencode -y
```

They live in `~/.agents/skills` for the OpenCode agent. See
[`AGENTS.md`](AGENTS.md) for the working agreement used by coding agents.
