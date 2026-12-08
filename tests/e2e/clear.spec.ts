import { expect, test } from "./fixtures";
import { bookmarksPageHtml, bookmarksResponse } from "./bookmarks-data";
import {
  openPopup,
  readSaves,
  readStorage,
  record,
  seedLibrary,
} from "./helpers";

async function routeBookmarks(context: Parameters<typeof openPopup>[0]) {
  await context.route("https://x.com/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/i/api/")) {
      await route.fulfill({ json: bookmarksResponse });
      return;
    }
    await route.fulfill({ contentType: "text/html", body: bookmarksPageHtml });
  });
}

async function clearLibrary(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Clear library" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Clear everything" }).click();
}

test("Clear Everything closes the celebration and cancels the sync", async ({
  context,
  extensionId,
}) => {
  const setup = await openPopup(context, extensionId);
  await seedLibrary(setup, {
    settings: {
      syncPauseMs: 200,
      syncMaxPages: 1,
      syncCheckEveryMs: 100,
      readingPauseSeconds: 1,
    },
  });
  await setup.evaluate(async () => {
    const api = (globalThis as any).chrome;
    await api.storage.local.set({ echomarkIgnitionAt: Date.now() });
    await api.storage.local.remove("echomarkLastFullSync");
  });
  await setup.close();

  await routeBookmarks(context);

  const xPage = await context.newPage();
  await xPage.goto("https://x.com/i/bookmarks");
  const dialog = xPage.locator('[data-slot="dialog-content"]');
  await expect(dialog).toBeVisible({ timeout: 20_000 });

  const popup = await openPopup(context, extensionId);
  await clearLibrary(popup);

  await expect(dialog).toBeHidden({ timeout: 5_000 });
  await expect(xPage.locator(".echo-sync-pill")).toHaveCount(0);

  const stored = await readStorage(popup, [
    "echomarkClearAt",
    "echomarkLastFullSync",
    "echomarkInbox",
  ]);
  expect(typeof stored.echomarkClearAt).toBe("number");
  expect(typeof stored.echomarkLastFullSync).toBe("number");
  expect(stored.echomarkInbox ?? []).toEqual([]);
  await expect.poll(async () => (await readSaves(popup)).length).toBe(0);

  await xPage.waitForTimeout(2500);
  await expect(dialog).toHaveCount(0);
  await expect(xPage.locator(".echo-sync-pill")).toHaveCount(0);
  await expect(
    popup.getByRole("heading", { name: "Your saves echo back." }),
  ).toBeVisible();
});

test("Clear Everything stops an active sync and does not restart it", async ({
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
    await api.storage.local.remove("echomarkLastFullSync");
  });
  await setup.close();

  await routeBookmarks(context);

  const xPage = await context.newPage();
  await xPage.goto("https://x.com/i/bookmarks");
  await expect(xPage.locator(".echo-sync-pill")).toBeVisible({
    timeout: 15_000,
  });

  const popup = await openPopup(context, extensionId);
  await clearLibrary(popup);

  await expect(xPage.locator(".echo-sync-pill")).toHaveCount(0, {
    timeout: 5_000,
  });
  await xPage.waitForTimeout(3000);
  await expect(xPage.locator(".echo-sync-pill")).toHaveCount(0);
  expect(await readSaves(popup)).toHaveLength(0);
});

test("Clear Everything dismisses a visible reminder", async ({
  context,
  extensionId,
}) => {
  const setup = await openPopup(context, extensionId);
  await seedLibrary(setup, {
    records: [
      record("1", "kubernetes scaling guide", [1, 0, 0, 0]),
      record("2", "kubernetes scaling notes", [1, 0, 0, 0]),
    ],
    settings: {
      readingPauseSeconds: 1,
      toastLifetimeSeconds: 20,
      keepPinVisible: true,
      meaningMatchPercent: 45,
    },
  });
  await setup.close();

  await context.route("https://x.com/**", async (route) => {
    await route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html><head><style>
        html,body{margin:0;height:100%;background:#000;color:#e7e9ea;font-family:system-ui}
        article{position:absolute;top:35%;left:24px;right:24px;min-height:220px;padding:20px;border:1px solid #2f3336;border-radius:16px}
      </style></head><body>
        <article data-testid="tweet">
          <div data-testid="tweetText">Kubernetes autoscaling deep dive</div>
          <a href="/dev/status/999">open</a>
        </article>
      </body></html>`,
    });
  });

  const xPage = await context.newPage();
  await xPage.goto("https://x.com/home");
  await expect(
    xPage.locator('[data-slot="toast-title"]', {
      hasText: "You saved 2 posts about kubernetes",
    }),
  ).toBeVisible({ timeout: 20_000 });

  const popup = await openPopup(context, extensionId);
  await clearLibrary(popup);

  await expect(
    xPage.locator('[data-slot="toast-title"]'),
  ).toHaveCount(0, { timeout: 5_000 });
  await expect(
    xPage.getByRole("button", { name: "Saved topics" }),
  ).toBeVisible();
  expect(await readSaves(popup)).toHaveLength(0);
});
