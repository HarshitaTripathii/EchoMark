# Working agreement for coding agents

Read this before changing EchoMark. The goal is that any feature can be
verified end-to-end without a human touching Chrome.

## The one command

```bash
bun run verify
```

This is the definition of done: typecheck, unit tests, real build, and
Playwright E2E against the built extension. Do not hand work back if it fails.
If a change is UI-only, you may use `bun run verify:fast` while iterating, but
finish with `bun run verify`.

## Skills to load

- `ui-sdk` — required before touching `src/entrypoints/**` or `src/components/**`.
  Read `node_modules/@ui-sdk/react/docs/llms.txt` and the component page you use.
- `frontend-design` — required for new visual work.
- `emil-design-eng` — required for interaction, motion, and polish decisions.

## Architecture rules

- Pure logic lives in `src/lib/**` and takes data as arguments. No DOM, no
  `browser.*`, no Dexie inside the matcher, topics, parser, or vector helpers.
- Topic grouping is concept-first: nearest concept in `public/concepts.json`,
  then its broad group; saves that miss the catalog fall back to semantic
  clustering and a final `Other` label. Keep this logic pure in
  `src/lib/topics.ts`.
- Extension API calls and Dexie live at the edges: `src/background/**`,
  `src/content/**`, and entrypoint hooks.
- Every message is typed in `src/lib/messages.ts`. Add the request and response
  there first, then handle it in `src/background/index.ts`. The offscreen room's
  internal protocol (`OffscreenRequest` / `OffscreenResponse`) is typed there
  too; `src/entrypoints/offscreen/main.ts` is a real WXT entrypoint, not a
  copied public script.
- UI surfaces are React. The popup component takes plain props so it can be
  rendered in Vitest without an extension runtime. The hook file (`Popup.tsx`)
  owns messaging. There is no separate saves page; the pin panel is the library.
- Content-script UI renders inside one open shadow root (`#echomark-root`).
  Styles live in `src/content/overlay.css` and are injected with `?inline`.
- Open saved X posts with `{ kind: "open-url" }`; the background validates the
  URL and navigates the sender tab in place with `browser.tabs.update`, so back
  and forward keep working. Do not use `window.open` from the content script,
  and do not open a separate EchoMark page.

## Adding a feature (the loop)

1. Write the pure function and its unit test in `tests/unit`.
2. If it is user-visible, add a Playwright test in `tests/e2e`.
3. Seed state through the real extension: open `popup.html`, write to IndexedDB
   and `chrome.storage.local`, then reload. Do not mock the database in E2E.
4. Run `bun run verify`.

E2E conventions:

- `tests/e2e/fixtures.ts` launches a persistent Chromium with
  `.output/chrome-mv3` loaded.
- Route `https://x.com/**` to a fake page when testing content scripts.
- The page hook is exercised by a fake GraphQL `Bookmarks` response.
- The AI model is intentionally not vendored in CI. The tests assert the
  graceful family/literal fallback. `tests/e2e/ai.spec.ts` is model-gated: it
  skips without the model, and with `bun run vendor` it proves the offscreen
  room, embedding backfill, concept catalog, and a real meaning match.
- The floating 24-hour Inbox handler is covered by
  `tests/e2e/inbox.spec.ts`. `tests/e2e/toast.spec.ts` covers the one-line
  toast, the 24-hour missed inbox, and the direct saved-tweet link. Topic
  browsing lives in the popup and is covered by `tests/e2e/popup.spec.ts`.
- Ignition/celebration is covered by `tests/e2e/celebration.spec.ts`. It arms
  `echomarkIgnitionAt`, clears `echomarkLastFullSync`, and drives a real sync.
  Keep its sync settings fast but deterministic; the page refetches the fake
  bookmark page repeatedly so capture cannot race the scroll session.
- Prefer locators by role/name. For ui-sdk slots, `[data-slot="toast-title"]`
  is stable. Scope duplicate text (the toast announcer also contains it).

## UI rules

- The most frequent task owns the top of the popup. Everything else is behind
  the collapsed Settings accordion.
- Minimal, functional, quiet. No eyebrow labels, no all-caps tracked labels, no
  decorative gradients, no rounded-card grid for its own sake.
- One accent color for the primary action. Destructive actions are quiet until
  hovered.
- Use ui-sdk components for anything interactive. Do not hand-roll `role`
  attributes that ui-sdk already provides. The celebration is a ui-sdk
  `Dialog` so focus trapping, Escape, and focus return are handled for us.
- The overlay wrapper is `pointer-events: none`. Any new floating surface must
  opt back in with `pointer-events: auto`. The celebration dialog renders
  outside the overlay wrapper for exactly this reason.
- Clearing the library must cancel the bookmarks sync, dismiss the celebration
  and toast, clear the inbox, and stamp `echomarkLastFullSync` so nothing
  restarts auto-scroll. A new scan starts only from the first-run action.
- The sync pill sits left of the Inbox handler; the toast sits above it. The
  handler must not move when a toast appears. Keep those boxes from overlapping.
- The floating handler is a **24-hour Inbox only**. It shows missed
  notifications, hides at zero, and never lists topics. Topic browsing lives in
  the popup. Do not show internal matching language in the UI. The toast is one
  line plus a small View post link. The handler's concave ear and panel share
  the popup's obsidian-blue language.
- Label every control. Run the agent test in `tests/unit/popup-agent.test.tsx`
  after changing the popup.

## Privacy invariants

- Only `storage`, `offscreen`, and `tabs` permissions.
- Host access only for `x.com`, `twitter.com`, and the optional email Worker.
- The extension makes no network calls except packaged local model files, X's
  own page requests, and the optional email Worker.
- The email Worker stores only the email address, selected topic, author,
  one-line post text, post URL, and last-sent timestamps. No full library, DMs,
  or passwords.
- The Resend API key lives only in the Worker secret. Never put it in the
  extension, source, or a release.
- Never add analytics, advertising pixels, remote fonts, or tracking links.
