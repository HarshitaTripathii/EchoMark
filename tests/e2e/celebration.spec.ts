import { expect, test } from "./fixtures";
import { bookmarksPageHtml, bookmarksResponse } from "./bookmarks-data";
import { openPopup, seedLibrary } from "./helpers";

async function armIgnition(
  context: Parameters<typeof openPopup>[0],
  extensionId: string,
  withSettings: boolean,
) {
  const page = await openPopup(context, extensionId);
  if (withSettings) {
    await seedLibrary(page, {
      settings: {
        syncPauseMs: 600,
        syncMaxPages: 1,
        syncCheckEveryMs: 100,
        readingPauseSeconds: 1,
        reminderFrequency: "balanced",
      },
    });
  }
  await page.evaluate(async () => {
    const api = (globalThis as any).chrome;
    await api.storage.local.set({ echomarkIgnitionAt: Date.now() });
    await api.storage.local.remove("echomarkLastFullSync");
  });
  await page.close();
}

test("celebrates the first sync, traps focus, and can start scrolling", async ({
  context,
  extensionId,
}) => {
  await context.route("https://x.com/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/i/api/")) {
      await route.fulfill({ json: bookmarksResponse });
      return;
    }
    await route.fulfill({ contentType: "text/html", body: bookmarksPageHtml });
  });

  await armIgnition(context, extensionId, true);
  const page = await context.newPage();
  await page.goto("https://x.com/i/bookmarks");

  const dialog = page.locator('[data-slot="dialog-content"]');
  const start = page.locator(".echo-celebration-action");
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await expect(dialog).toHaveAttribute("role", "dialog");
  await expect(page.getByText("You're all set.")).toBeVisible();
  await expect(start).toBeFocused({ timeout: 5_000 });
  await expect(
    start.evaluate((element) => getComputedStyle(element).fontFamily),
  ).resolves.toContain("Instrument Sans");

  await page.emulateMedia({ reducedMotion: "reduce" });
  const durations = await page.evaluate(() => {
    const shadow = document.getElementById("echomark-root")?.shadowRoot;
    const card = shadow?.querySelector('[data-slot="dialog-content"]');
    const backdrop = shadow?.querySelector(".echo-celebration-backdrop");
    return [
      card ? getComputedStyle(card).transitionDuration : "",
      backdrop ? getComputedStyle(backdrop).transitionDuration : "",
    ];
  });
  for (const duration of durations) {
    expect(
      duration
        .split(",")
        .every((value) => Number.parseFloat(value) <= 0.02),
    ).toBe(true);
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden({ timeout: 5_000 });

  await armIgnition(context, extensionId, false);
  await page.reload();
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await start.click();
  await page.waitForURL("https://x.com/home", { timeout: 10_000 });
});
