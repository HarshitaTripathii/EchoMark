# EchoMark — your saves echo back

A Chrome extension for X (Twitter).

**The problem:** people save tweets on X and never open them again.
The saves become a graveyard.

**EchoMark's job:** while you scroll, it quietly notices the topics
you're reading. If you have a real pile of saves on that topic,
it shows one small toast: *"You have 6 saved posts about AWS →"*.
One toast per topic. Max 3 per session. Never irritating.

## Status (our build diary)

- [x] Milestone 1 — Skeleton (loads in Chrome, popup works)
- [x] Milestone 2 — The Library (reads your saved posts, quietly)
- [x] Milestone 3 — The Brain (groups saves into topics)
- [ ] Milestone 4 — The Watcher (notices when you pause & read)
- [ ] Milestone 5 — The Toast (the full moment)

## How to load it (once)

1. Open Chrome → go to `chrome://extensions`
2. Turn ON "Developer mode" (top right)
3. Click "Load unpacked"
4. Choose the folder: `echomark/dist`
5. Done — EchoMark appears on your toolbar.

## How to test after every change

1. I rebuild → you click the ↻ (reload) button on EchoMark's card
   in `chrome://extensions`
2. Open x.com, press F12 → Console. Watcher says hello there.
3. Tell me what you saw.

## How to rebuild (for me, or for you)

```
bun run build
```

## Rules we live by

- Local only. Nothing ever leaves the user's browser.
- Two permissions only: storage + access to x.com.
- All tuning numbers live in `src/settings.ts` — one file.
- Small milestones, always working.
