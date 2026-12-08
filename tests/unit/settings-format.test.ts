import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  applyFrequency,
  mergeSettings,
} from "@/lib/settings";
import { actionLabel, anchorLine, topicKey, wording } from "@/lib/format";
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
  },
};

describe("toast copy", () => {
  it("names the topic and count", () => {
    expect(wording(match)).toBe("You saved 4 posts about Kubernetes");
    expect(
      wording({ ...match, kind: "author", keyword: "awscloud" }),
    ).toBe("You saved 4 posts from @awscloud");
  });

  it("shows the saved post that triggered the echo", () => {
    expect(anchorLine(match)).toBe(
      "From your saves: “EC2 autoscaling tips”",
    );
    expect(actionLabel(match)).toBe("View 4 posts");
  });

  it("keys a topic by kind and name", () => {
    expect(topicKey(match)).toBe("meaning:Kubernetes");
  });
});
