import { browser } from "wxt/browser";
import type { Concept } from "./types";

export type FamilyIndex = {
  wordToFamily: Map<string, string>;
  familyWords: Map<string, string[]>;
};

let familiesCache: FamilyIndex | null = null;

export async function loadFamilies(): Promise<FamilyIndex> {
  if (familiesCache) return familiesCache;
  const wordToFamily = new Map<string, string>();
  const familyWords = new Map<string, string[]>();
  try {
    const url = browser.runtime.getURL("/families.json");
    const response = await fetch(url);
    const json = (await response.json()) as Record<string, string[]>;
    for (const family of Object.keys(json)) {
      if (family.startsWith("_")) continue;
      const words = (json[family] ?? []).map((word) => word.toLowerCase());
      familyWords.set(family, words);
      for (const word of words) wordToFamily.set(word, family);
    }
  } catch {
    // The family road is optional; the literal road still works.
  }
  familiesCache = { wordToFamily, familyWords };
  return familiesCache;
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

export type ConceptGroupMap = Record<string, string>;

let groupsCache: ConceptGroupMap | null = null;

export async function loadConceptGroups(): Promise<ConceptGroupMap> {
  if (groupsCache) return groupsCache;
  const map: ConceptGroupMap = {};
  try {
    const url = browser.runtime.getURL("/concepts.json");
    const response = await fetch(url);
    const json = (await response.json()) as {
      groups?: Record<string, string[]>;
    };
    for (const [group, names] of Object.entries(json.groups ?? {})) {
      for (const name of names) map[name] = group;
    }
  } catch {
    // Grouping is optional; without it topics fall back to concept names.
  }
  groupsCache = map;
  return map;
}

export async function getStoredConcepts(): Promise<Concept[]> {
  const saved = await browser.storage.local.get("echomarkConcepts");
  return (saved.echomarkConcepts as Concept[] | undefined) ?? [];
}
