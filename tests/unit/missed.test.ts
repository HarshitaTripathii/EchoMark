import { beforeEach, describe, expect, it } from "vitest";
import { browser } from "wxt/browser";
import {
  addMissed,
  clearMissed,
  getMissedSnapshot,
  refreshMissed,
} from "@/content/missed-store";
import type { Match } from "@/lib/types";

const match: Match = {
  keyword: "AWS & Cloud",
  kind: "meaning",
  strength: 75,
  count: 4,
  road: "family",
  anchor: {
    id: "1",
    text: "EC2 autoscaling tips",
    authorHandle: "awscloud",
    authorName: "AWS Cloud",
    url: "https://x.com/awscloud/status/1",
  },
};

describe("missed notifications", () => {
  beforeEach(async () => {
    await clearMissed();
  });

  it("keeps a missed notification for twenty-four hours", async () => {
    await addMissed(match);
    const item = getMissedSnapshot().items[0];
    expect(item).toMatchObject({
      keyword: "AWS & Cloud",
      title: "Saved post: AWS & Cloud",
      url: "https://x.com/awscloud/status/1",
    });
    expect(item!.expiresAt - Date.now()).toBeGreaterThan(23.9 * 60 * 60_000);
  });

  it("drops an expired reminder on refresh", async () => {
    await addMissed(match);
    const item = getMissedSnapshot().items[0]!;
    await browser.storage.local.set({
      echomarkMissed: [{ ...item, expiresAt: Date.now() - 1 }],
    });
    await refreshMissed();
    expect(getMissedSnapshot().items).toEqual([]);
  });

  it("keeps one reminder per topic", async () => {
    await addMissed(match);
    await addMissed({ ...match, anchor: { ...match.anchor!, id: "2" } });
    expect(getMissedSnapshot().items).toHaveLength(1);
  });
});
