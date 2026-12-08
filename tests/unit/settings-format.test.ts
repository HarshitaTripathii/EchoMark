import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  applyFrequency,
  mergeSettings,
} from "@/lib/settings";
import { actionLabel, topicKey, wording } from "@/lib/format";
import type { Match } from "@/lib/types";

describe("settings", () => {
  it("fills missing values from the defaults", () => {
    const settings = mergeSettings({ readingPauseSeconds: 3 });
    expect(settings.readingPauseSeconds).toBe(3);
    expect(settings.syncPauseMs).toBe(DEFAULT_SETTINGS.syncPauseMs);
    expect(settings.keepPinVisible).toBe(true);
  });

  it("applies the frequency preset when saving", () => {
    expect(
      applyFrequency(mergeSettings({ reminderFrequency: "rare" }))
        .minGapBetweenToastsMinutes,
    ).toBe(5);
    expect(
      applyFrequency(mergeSettings({ reminderFrequency: "often" }))
        .minGapBetweenToastsMinutes,
    ).toBe(1);
  });

  it("keeps the default gap for an unknown frequency", () => {
    const settings = applyFrequency(
      mergeSettings({ reminderFrequency: "wild" as never }),
    );
    expect(settings.minGapBetweenToastsMinutes).toBe(
      DEFAULT_SETTINGS.minGapBetweenToastsMinutes,
    );
  });
});

const match: Match = {
  keyword: "Kubernetes",
  kind: "meaning",
  strength: 87,
  count: 4,
  road: "meaning",
  anchor: {
    id: "1",
    text: "EC2 autoscaling tips",
    authorHandle: "awscloud",
    authorName: "AWS Cloud",
    url: "https://x.com/awscloud/status/1",
  },
};

describe("toast copy", () => {
  it("is one short line", () => {
    expect(wording(match)).toBe("Saved post: Kubernetes");
    expect(
      wording({ ...match, kind: "author", keyword: "awscloud" }),
    ).toBe("Saved post from @awscloud");
    expect(actionLabel()).toBe("View post");
  });

  it("keys a topic by kind and name", () => {
    expect(topicKey(match)).toBe("meaning:Kubernetes");
  });
});
