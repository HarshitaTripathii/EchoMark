import { browser } from "wxt/browser";
import type { Concept } from "./types";

let familiesCache: Map<string, string> | null = null;

export async function loadFamilies(): Promise<Map<string, string>> {
  if (familiesCache) return familiesCache;
  const map = new Map<string, string>();
  try {
    const url = browser.runtime.getURL("/families.json");
    const response = await fetch(url);
    const json = (await response.json()) as Record<string, string[]>;
    for (const family of Object.keys(json)) {
      if (family.startsWith("_")) continue;
      for (const word of json[family] ?? []) {
        map.set(word.toLowerCase(), family);
      }
    }
  } catch {
    // The family road is optional; the literal road still works.
  }
  familiesCache = map;
  return map;
}

export function clearFamiliesCache(): void {
  familiesCache = null;
}

export async function loadConceptNames(): Promise<string[]> {
  const url = browser.runtime.getURL("/concepts.json");
  const response = await fetch(url);
  const json = (await response.json()) as { concepts: string[] };
  return json.concepts ?? [];
}

export async function getStoredConcepts(): Promise<Concept[]> {
  const saved = await browser.storage.local.get("echomarkConcepts");
  return (saved.echomarkConcepts as Concept[] | undefined) ?? [];
}
