// ─────────────────────────────────────────────────────────────
// EchoMark — THE TUNING PANEL
//
// Every number that controls EchoMark's behaviour lives HERE.
// Nothing else in the code has magic numbers.
// When the survey (Milestone 3+) says "toasts feel too rare",
// we change ONE number in this file. That's it.
// ─────────────────────────────────────────────────────────────

export const SETTINGS = {
  // ── The Watcher ────────────────────────────────────────
  // how long the user must pause on a tweet before we say
  // "okay, this person is READING, not skimming"
  readingPauseSeconds: 5,

  // ── The Decider (when is a toast worth showing?) ───────
  // how much the current post must overlap with a saved
  // topic ("more than half related" rule)
  matchStrengthPercent: 50,

  // a topic must have at least this many saved posts before
  // we ever remind anyone about it (1 random save ≠ interest)
  minSavesPerTopic: 3,

  // ── ⚡ TESTING MODE — maximum toast frequency while we test ──
  // LAUNCH VALUES (restore at the 1.0.0 stamp):
  //   maxToastsPerSession: 3   minGapBetweenToastsMinutes: 10
  //   toastsPerTopicPerSession: 1   quietAfterIgnoreHours: 24
  //   quietAfterClickDays: 7
  maxToastsPerSession: 50,
  minGapBetweenToastsMinutes: 0,
  toastsPerTopicPerSession: 50, // how often ONE topic may speak per session
  quietAfterIgnoreHours: 0,
  quietAfterClickDays: 0,

  // how long a toast stays on screen before walking away
  toastLifetimeSeconds: 8,

  // ── The Library sync (Milestone 2) ────────────────────────
  // how fast we auto-scroll the bookmarks page — 2 seconds
  // matches the pacing of battle-tested X scrapers (be gentle)
  syncPauseMs: 2000,

  // hard safety caps so a sync can never run forever
  syncMaxPages: 40,
  syncMaxMinutes: 5,

  // how often we check "are we on the bookmarks page?"
  // (x.com doesn't reload when you click around, so we watch)
  syncCheckEveryMs: 3000,

  // ── The Brain (Milestone 3) ─────────────────────────────────
  // a word must appear in this many saves before it becomes a
  // topic shown in the popup (the toast gate is stricter, above)
  topicMinTweetsForDisplay: 2,

  // ── The Brain v2: meaning clusters + real concept names ────
  // how close two saves must be (by meaning) to share a cluster
  clusterSimilarityPercent: 50,

  // how close a cluster must sit to a catalog concept to earn
  // that concept's REAL name (below this: fallback two-word name)
  conceptMatchPercent: 42,

  // how many topic chips fit in the popup
  topicsShownInPopup: 10,

  // (the quieting numbers live in TESTING MODE above —
  //  launch values are noted right next to them)

  // ── Road 3: MEANING v2 (the AI, top priority) ────────────────
  // how close a post must be to the CLOSEST single save in a
  // pile ("this reminds me of that one save"). Related posts
  // score ~40-60 on this scale; unrelated ones ~10-30.
  meaningMatchPercent: 45,

  // a pile needs this many saves before it can ever match
  minSavesForMatch: 2,

  // ── The recall handle (the second chance) ────────────────────
  // after a toast vanishes unseen, a small handle stays clickable
  // for this long, so busy users can recall what they missed
  recallHandleSeconds: 60,

  // ── UI placement ────────────────────────────────────────────
  // X keeps its chat (DM) button in the bottom-right corner (~64px
  // wide, ~28px from the edge). Everything we float shifts LEFT by
  // this much so we never sit on top of X's own UI.
  uiRightOffsetPx: 104,
};
