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

test("shows the library on Home and browses topics and posts in Topics", async ({
  context,
  extensionId,
}) => {
  const page = await openPopup(context, extensionId);
  await seedLibrary(page, { records: library });
  await page.reload();

  await expect(page.getByText("7", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Shows matching X bookmarks as you scroll."),
  ).toBeVisible();

  const homeBox = await page.locator(".popup-shell").boundingBox();
  await page.getByRole("button", { name: "Your library" }).click();
  const topicsBox = await page.locator(".popup-shell").boundingBox();
  await expect(page.getByText(/kubernetes/i).first()).toBeVisible();
  await expect(page.getByText(/tokyo|food/i).first()).toBeVisible();

  await page.getByRole("tab", { name: "Settings" }).click();
  const settingsBox = await page.locator(".popup-shell").boundingBox();
  expect(homeBox?.height).toBe(topicsBox?.height);
  expect(settingsBox?.height).toBe(homeBox?.height);

  await page.getByRole("tab", { name: "Topics" }).click();
  await page.getByRole("button", { name: /Open kubernetes/i }).click();
  await expect(
    page.getByRole("button", { name: "Back to topics" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Open post by @/ }).first(),
  ).toBeVisible();
});

test("persists settings, email preference, and clears the library + topics after confirmation", async ({
  context,
  extensionId,
}) => {
  const page = await openPopup(context, extensionId);
  await seedLibrary(page, { records: library.slice(0, 2) });
  await page.reload();

  const reminders = page.getByRole("switch", { name: "Remind me on X" });
  await reminders.click();
  await expect(
    page.getByText("Paused. Your library stays safe."),
  ).toBeVisible();
  await expect
    .poll(async () => {
      const stored = await readStorage(page, ["echomarkSettings"]);
      return (stored.echomarkSettings as { remindersEnabled?: boolean })
        .remindersEnabled;
    })
    .toBe(false);

  await page.getByRole("tab", { name: "Settings" }).click();
  await page
    .getByRole("textbox", { name: "Email address" })
    .fill("arya216@gmail.com");
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect
    .poll(async () => {
      const stored = await readStorage(page, ["echomarkSettings"]);
      return (stored.echomarkSettings as { emailAddress?: string })
        .emailAddress;
    })
    .toBe("arya216@gmail.com");

  await page.getByRole("button", { name: "Clear library" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Clear 2 saved posts?")).toBeVisible();

  await dialog.getByRole("button", { name: "Clear library" }).click();

  await expect(
    page.getByRole("button", { name: "Scan my saved posts" }),
  ).toBeVisible();
  await expect.poll(async () => (await readSaves(page)).length).toBe(0);

  await page.getByRole("tab", { name: "Topics" }).click();
  await expect(page.getByText("No topics yet")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Scan bookmarks" }),
  ).toBeVisible();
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
