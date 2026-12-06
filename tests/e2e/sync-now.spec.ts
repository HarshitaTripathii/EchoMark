import { expect, test } from "./fixtures";
import { bookmarksPageHtml, bookmarksResponse } from "./bookmarks-data";
import { openPopup, readStorage, record, seedLibrary } from "./helpers";

test("Sync now forces a sync and does not re-arm celebration for an existing library", async ({
  context,
  extensionId,
}) => {
  const page = await openPopup(context, extensionId);
  await seedLibrary(page, {
    records: [
      record("1", "kubernetes scaling guide", [1, 0, 0, 0]),
      record("2", "kubernetes ingress notes", [1, 0, 0, 0]),
    ],
    settings: {
      syncPauseMs: 300,
      syncMaxPages: 1,
      syncCheckEveryMs: 100,
      readingPauseSeconds: 1,
      reminderFrequency: "balanced",
    },
  });
  const seededStamp = Date.now() - 5 * 60_000;
  await page.evaluate(async (stamp) => {
    const api = (globalThis as any).chrome;
    await api.storage.local.set({
      echomarkLastFullSync: stamp,
      echomarkIgnitionAt: Date.now(),
    });
  }, seededStamp);
  await page.reload();
  await expect(page.locator(".library-count")).toBeVisible();
  await context.route("https://x.com/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/i/api/")) {
      await route.fulfill({ json: bookmarksResponse });
      return;
    }
    await route.fulfill({ contentType: "text/html", body: bookmarksPageHtml });
  });

  const opened = context.waitForEvent("page");
  await page.getByRole("button", { name: "Sync now" }).click();
  const openedPage = await opened;
  await openedPage.close();

  const verifier = await context.newPage();
  await verifier.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect
    .poll(async () => {
      const stored = await readStorage(verifier, [
        "echomarkLastFullSync",
        "echomarkIgnitionAt",
      ]);
      const stamp = stored.echomarkLastFullSync as number | undefined;
      return stamp === undefined || stamp > seededStamp;
    })
    .toBe(true);

  const cleared = await readStorage(verifier, [
    "echomarkLastFullSync",
    "echomarkIgnitionAt",
  ]);
  expect(cleared.echomarkIgnitionAt).toBeUndefined();

  const bookmarks = await context.newPage();
  await bookmarks.goto("https://x.com/i/bookmarks");
  await expect
    .poll(
      async () => {
        const stored = await readStorage(verifier, ["echomarkLastFullSync"]);
        return (stored.echomarkLastFullSync as number | undefined) ?? 0;
      },
      { timeout: 20_000 },
    )
    .toBeGreaterThan(seededStamp);

  await bookmarks.waitForTimeout(500);
  await expect(
    bookmarks.locator('[data-slot="dialog-content"]'),
  ).toHaveCount(0);
});
