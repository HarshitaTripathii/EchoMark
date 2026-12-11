import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  applyFrequency,
  mergeSettings,
} from "@/lib/settings";
import { actionLabel, relativeTime, topicKey, wording } from "@/lib/format";
import type { Match } from "@/lib/types";

describe("settings", () => {
  it("fills missing values from the defaults", () => {
    const settings = mergeSettings({ readingPauseSeconds: 3 });
    expect(settings.readingPauseSeconds).toBe(3);
    expect(settings.syncPauseMs).toBe(DEFAULT_SETTINGS.syncPauseMs);
    expect(settings.emailEnabled).toBe(true);
    expect(settings.emailStatus).toBe("idle");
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

describe("relativeTime", () => {
  it("formats elapsed sync time cleanly from seconds to multi-day gaps", () => {
    const now = Date.now();
    expect(relativeTime(null)).toBe("Not synced yet");
    expect(relativeTime(now - 10_000)).toBe("Synced just now");
    expect(relativeTime(now - 5 * 60_000)).toBe("Synced 5m ago");
    expect(relativeTime(now - 2 * 3_600_000)).toBe("Synced 2h ago");
    expect(relativeTime(now - 24 * 3_600_000)).toBe("Synced 1 day ago");
    expect(relativeTime(now - 2 * 86_400_000)).toBe("Synced 2 days ago");
    expect(relativeTime(now - 10 * 86_400_000)).toBe("Synced 10 days ago");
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
