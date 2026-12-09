import { describe, expect, it } from "vitest";
import { needsConceptRefresh } from "@/lib/concept-catalog";
import type { Concept } from "@/lib/types";

const concept = (name: string): Concept => ({ name, embedding: [1, 0] });

describe("needsConceptRefresh", () => {
  it("refreshes when the catalog grew", () => {
    expect(
      needsConceptRefresh(["Sports", "Movies & TV"], [concept("Sports")]),
    ).toBe(true);
  });

  it("refreshes when a name changed", () => {
    expect(
      needsConceptRefresh(["Sports", "Movies & TV"], [
        concept("Sports"),
        concept("Movies"),
      ]),
    ).toBe(true);
  });

  it("keeps an exact catalog", () => {
    expect(
      needsConceptRefresh(["Sports", "Movies & TV"], [
        concept("Movies & TV"),
        concept("Sports"),
      ]),
    ).toBe(false);
  });

  it("does not wipe a cache when the catalog is empty", () => {
    expect(needsConceptRefresh([], [concept("Sports")])).toBe(false);
  });
});
