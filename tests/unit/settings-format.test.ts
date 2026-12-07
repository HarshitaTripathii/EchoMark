import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, mergeSettings } from "@/lib/settings";
import { topicKey, whyLine, wording } from "@/lib/format";
import type { Match } from "@/lib/types";

describe("mergeSettings", () => {
  it("fills missing values from the defaults", () => {
    const settings = mergeSettings({ readingPauseSeconds: 3 });
    expect(settings.readingPauseSeconds).toBe(3);
    expect(settings.syncPauseMs).toBe(DEFAULT_SETTINGS.syncPauseMs);
  });

  it("applies the frequency preset", () => {
    expect(mergeSettings({ reminderFrequency: "rare" })).toMatchObject({
      maxToastsPerSession: 1,
      minGapBetweenToastsMinutes: 30,
    });
    expect(mergeSettings({ reminderFrequency: "often" })).toMatchObject({
      maxToastsPerSession: 8,
      minGapBetweenToastsMinutes: 3,
    });
  });

  it("ignores an unknown frequency", () => {
    const settings = mergeSettings({
      reminderFrequency: "wild" as never,
    });
    expect(settings.maxToastsPerSession).toBe(
      DEFAULT_SETTINGS.maxToastsPerSession,
    );
  });
});

const match: Match = {
  keyword: "Kubernetes",
  kind: "meaning",
  strength: 87,
  count: 4,
  road: "meaning",
};

describe("toast wording", () => {
  it("names the topic and count", () => {
    expect(wording(match)).toBe("You have 4 saved posts about Kubernetes");
    expect(
      wording({ ...match, kind: "author", keyword: "awscloud" }),
    ).toBe("You've saved 4 posts from @awscloud");
  });

  it("explains which road matched", () => {
    expect(whyLine(match)).toBe("Matched by meaning · 87%");
    expect(whyLine({ ...match, road: "family" })).toBe(
      "Matched by topic family",
    );
    expect(whyLine({ ...match, road: "literal" })).toBe(
      "Matched by an exact topic word",
    );
  });

  it("keys a topic by kind and name", () => {
    expect(topicKey(match)).toBe("meaning:Kubernetes");
  });
});
