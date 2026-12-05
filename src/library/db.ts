// ─────────────────────────────────────────────────────────────
// The store — EchoMark's memory, inside the user's browser.
// Uses IndexedDB (the browser's built-in database) through a
// small friendly helper called Dexie. Nothing ever leaves here.
// ─────────────────────────────────────────────────────────────

import Dexie from "dexie";
import type { SavedTweet } from "./parse";

// one row in our library table
export type SaveRecord = SavedTweet & {
  savedAt: number; // when EchoMark captured it
  embedding?: number[]; // the tweet's meaning coordinate (Road 3)
};

class EchoMarkDB extends Dexie {
  saves!: Dexie.Table<SaveRecord, string>;

  constructor() {
    super("echomark");
    // "id" means: the tweet id is the unique key.
    // Saving the same tweet twice just updates it. No duplicates, ever.
    this.version(1).stores({ saves: "id" });
  }
}

export const db = new EchoMarkDB();
