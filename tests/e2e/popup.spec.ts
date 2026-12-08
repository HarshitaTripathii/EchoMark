import { expect, test } from "./fixtures";
import {
  extensionUrl,
  openPopup,
  readSaves,
  readStorage,
  record,
  seedLibrary,
} from "./helpers";

const library = [
  record("1", "kubernetes scaling guide", [1, 0, 0, 0]),
  record("2", "kubernetes ingress notes", [1, 0, 0, 0]),
  record("3", "kubernetes deployment list", [1, 0, 0, 0]),
  record("4", "kubernetes pod autoscaling", [1, 0, 0, 0]),
  record("5", "tokyo food guide", [0, 1, 0, 0]),
  record("6", "kyoto temple walk", [0, 1, 0, 0]),
  record("7", "osaka street food", [0, 1, 0, 0]),
];

test("shows the library, opens a topic, and filters its saves", async ({
  context,
  extensionId,
}) => {
  const page = await openPopup(context, extensionId);
  await seedLibrary(page, { records: library });
  await page.reload();

  await expect(page.getByText("7", { exact: true })).toBeVisible();
  await expect(page.getByText("2 topics", { exact: true })).toBeVisible();

  const topic = page.getByRole("button", { name: /Open kubernetes/i });
  await expect(topic).toBeVisible();

  const [savesPage] = await Promise.all([
    context.waitForEvent("page"),
    topic.click(),
  ]);
  await savesPage.waitForURL(/saves\.html/);

  await expect(
    savesPage.getByRole("heading", {
      name: /Saved posts about kubernetes/i,
    }),
  ).toBeVisible();
  await expect(savesPage.getByRole("link")).toHaveCount(4);
  await expect(
    savesPage.getByText("4 posts · newest saves first"),
  ).toBeVisible();

  const search = savesPage.getByRole("searchbox", {
    name: "Search saved posts",
  });
  await search.fill("ingress");
  await expect(savesPage.getByRole("link")).toHaveCount(1);
  await expect(
    savesPage.getByText("kubernetes ingress notes"),
  ).toBeVisible();
  await expect(
    savesPage.getByText("1 post · newest saves first"),
  ).toBeVisible();

  await savesPage.getByRole("button", { name: "Clear search" }).click();
  await expect(savesPage.getByRole("link")).toHaveCount(4);

  // The background closes the tab, so the click can reject mid-action.
  await Promise.allSettled([
    savesPage.waitForEvent("close"),
    savesPage.getByRole("button", { name: "Close this page" }).click(),
  ]);
  expect(savesPage.isClosed()).toBe(true);
});

test("persists settings and clears the library only after confirmation", async ({
  context,
  extensionId,
}) => {
  const page = await openPopup(context, extensionId);
  await seedLibrary(page, { records: library.slice(0, 2) });
  await page.reload();

  await page.getByRole("button", { name: "Settings" }).click();

  const reminders = page.getByRole("switch", {
    name: "Reminders while scrolling",
  });
  await reminders.click();
  await expect
    .poll(async () => {
      const stored = await readStorage(page, ["echomarkSettings"]);
      return (stored.echomarkSettings as { remindersEnabled?: boolean })
        .remindersEnabled;
    })
    .toBe(false);

  await page.getByRole("radio", { name: "Rare" }).click();
  await expect
    .poll(async () => {
      const stored = await readStorage(page, ["echomarkSettings"]);
      return (stored.echomarkSettings as { reminderFrequency?: string })
        .reminderFrequency;
    })
    .toBe("rare");
  const stored = await readStorage(page, ["echomarkSettings"]);
  expect(
    (stored.echomarkSettings as { minGapBetweenToastsMinutes?: number })
      .minGapBetweenToastsMinutes,
  ).toBe(5);

  await page.getByRole("button", { name: "Clear library" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByText("Clear your library?"),
  ).toBeVisible();

  await dialog.getByRole("button", { name: "Clear everything" }).click();

  await expect(
    page.getByRole("heading", { name: "Your saves echo back." }),
  ).toBeVisible();
  await expect.poll(async () => (await readSaves(page)).length).toBe(0);
});

test("starts the first scan from the primary action", async ({
  context,
  extensionId,
}) => {
  await context.route("https://x.com/**", async (route) => {
    await route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><html><body><h1>Bookmarks</h1></body></html>",
    });
  });

  const page = await openPopup(context, extensionId);
  await page.getByRole("button", { name: "Scan my saved posts" }).click();

  const verifier = await context.newPage();
  await verifier.goto(extensionUrl(extensionId, "popup.html"));
  await expect
    .poll(async () => {
      const stored = await readStorage(verifier, ["echomarkIgnitionAt"]);
      return typeof stored.echomarkIgnitionAt;
    })
    .toBe("number");
});

test("the popup page is reachable at the built path", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  const response = await page.goto(extensionUrl(extensionId, "popup.html"));
  expect(response?.status()).toBe(200);
});
