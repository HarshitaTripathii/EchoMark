import { expect, test } from "./fixtures";
import { bookmarksPageHtml, bookmarksResponse } from "./bookmarks-data";
import { openPopup, record, seedLibrary } from "./helpers";

test("the syncing pill does not overlap the inbox handler", async ({
  context,
  extensionId,
}) => {
  const setup = await openPopup(context, extensionId);
  await seedLibrary(setup, {
    records: [record("1", "kubernetes scaling guide", [1, 0, 0, 0])],
    settings: {
      syncPauseMs: 1500,
      syncMaxPages: 20,
      syncCheckEveryMs: 100,
      readingPauseSeconds: 1,
    },
  });
  await setup.evaluate(async () => {
    const api = (globalThis as any).chrome;
    const now = Date.now();
    await api.storage.local.remove("echomarkLastFullSync");
    await api.storage.local.set({
      echomarkMissed: [
        {
          id: "layout-1",
          key: "meaning:kubernetes",
          keyword: "kubernetes",
          kind: "meaning",
          title: "Saved post: kubernetes",
          url: "https://x.com/dev/status/1",
          expiresAt: now + 24 * 60 * 60_000,
        },
      ],
    });
  });
  await setup.close();

  await context.route("https://x.com/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/i/api/")) {
      await route.fulfill({ json: bookmarksResponse });
      return;
    }
    await route.fulfill({ contentType: "text/html", body: bookmarksPageHtml });
  });

  const xPage = await context.newPage();
  await xPage.goto("https://x.com/i/bookmarks");
  await expect(xPage.locator(".echo-sync-pill")).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    xPage.getByRole("button", { name: "Inbox, 1 missed" }),
  ).toBeVisible();

  const boxes = await xPage.evaluate(() => {
    const shadow = document.getElementById("echomark-root")?.shadowRoot;
    const pill = shadow?.querySelector(".echo-sync-pill");
    const pin = shadow?.querySelector(".echo-recall-handle");
    return {
      pill: pill?.getBoundingClientRect().toJSON(),
      pin: pin?.getBoundingClientRect().toJSON(),
    };
  });

  expect(boxes.pill).toBeTruthy();
  expect(boxes.pin).toBeTruthy();
  expect(boxes.pill!.right).toBeLessThan(boxes.pin!.left);
});
