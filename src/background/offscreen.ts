import { browser } from "wxt/browser";
import { db } from "../lib/db";
import { needsConceptRefresh } from "../lib/concept-catalog";
import { getStoredConcepts, loadConceptNames } from "../lib/dictionary";
import type { Concept } from "../lib/types";
import type { OffscreenRequest, OffscreenResponse } from "../lib/messages";

let embedBroken = false;
let requestSequence = 0;

async function ensureOffscreen(): Promise<boolean> {
  try {
    const offscreen = (browser as any).offscreen;
    if (!offscreen) return false;
    if (await offscreen.hasDocument()) return true;
    await offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["DOM_PARSER"],
      justification:
        "EchoMark computes meaning vectors locally for private topic matching",
    });
    return true;
  } catch (error: any) {
    if (String(error?.message ?? error).includes("single offscreen")) {
      return true;
    }
    console.log("[EchoMark] offscreen setup failed:", error?.message ?? error);
    return false;
  }
}


export async function embedTexts(
  texts: string[],
  timeoutMs = 6000,
): Promise<(number[] | null)[]> {
  if (embedBroken || texts.length === 0) {
    return texts.map(() => null);
  }

  const ready = await ensureOffscreen();
  if (!ready) {
    embedBroken = true;
    return texts.map(() => null);
  }

  const reqId = ++requestSequence;
  const request: OffscreenRequest = { kind: "embed-offscreen", texts, reqId };

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      embedBroken = true;
      console.log("[EchoMark] AI room timed out — falling back to word roads");
      resolve(texts.map(() => null));
    }, timeoutMs);

    try {
      browser.runtime.sendMessage(
        request,
        (reply: OffscreenResponse | undefined) => {
          clearTimeout(timer);
          if (browser.runtime.lastError || !reply?.vectors) {
            if (reply?.error) {
              embedBroken = true;
              console.log(
                "[EchoMark] AI room error — falling back to word roads:",
                reply.error,
              );
            }
            resolve(texts.map(() => null));
            return;
          }
          resolve(reply.vectors);
        },
      );
    } catch {
      clearTimeout(timer);
      embedBroken = true;
      resolve(texts.map(() => null));
    }
  });
}

let backfillRunning = false;
let backfillAgain = false;

export async function embedBackfill(): Promise<void> {
  if (embedBroken) return;
  if (backfillRunning) {
    backfillAgain = true;
    return;
  }

  backfillRunning = true;
  try {
    do {
      backfillAgain = false;
      for (let round = 0; round < 20; round++) {
        const all = await db.saves.toArray();
        const unembedded = all.filter((tweet) => !tweet.embedding).slice(0, 48);
        if (unembedded.length === 0) break;

        const vectors = await embedTexts(unembedded.map((tweet) => tweet.text));
        let stored = 0;
        for (let i = 0; i < unembedded.length; i++) {
          const vector = vectors[i];
          if (!vector) continue;
          await db.saves.update(unembedded[i]!.id, { embedding: vector });
          stored++;
        }
        if (stored === 0) break;
      }

      await ensureConceptEmbeddings();
    } while (backfillAgain);
  } finally {
    backfillRunning = false;
  }
}

async function ensureConceptEmbeddings(): Promise<void> {
  try {
    const names = await loadConceptNames();
    const existing = await getStoredConcepts();
    if (!needsConceptRefresh(names, existing)) return;

    const vectors = await embedTexts(names, 60_000);
    const concepts: Concept[] = names
      .map((name, index) => ({ name, embedding: vectors[index] }))
      .filter((concept): concept is Concept => Boolean(concept.embedding));

    if (concepts.length > 0) {
      await browser.storage.local.set({ echomarkConcepts: concepts });
      console.log(
        `[EchoMark] concept map ready (${concepts.length} topic names)`,
      );
    }
  } catch {
    // Fallback names are enough when the catalog cannot be embedded.
  }
}
