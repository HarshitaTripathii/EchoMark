import type { Concept } from "./types";

export function needsConceptRefresh(
  names: string[],
  existing: Concept[],
): boolean {
  if (names.length === 0) return false;
  if (existing.length !== names.length) return true;
  const existingNames = new Set(existing.map((concept) => concept.name));
  return !names.every((name) => existingNames.has(name));
}
