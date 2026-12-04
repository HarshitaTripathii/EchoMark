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

  // hard caps so we can NEVER become irritating
  maxToastsPerSession: 3,
  minGapBetweenToastsMinutes: 10,

  // how long a toast stays on screen before walking away
  toastLifetimeSeconds: 8,
};
