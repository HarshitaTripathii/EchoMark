import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { openPopup, record, seedLibrary } from "./helpers";

const xPageHtml = `<!doctype html>
<html>
  <body style="margin:0;background:#000">
    <main style="height:100vh"></main>
  </body>
</html>`;

const saves = [
  record("1", "kubernetes scaling runtime", [1, 0, 0, 0]),
  record("2", "kubernetes ingress routing", [1, 0, 0, 0]),
  record("3", "ui typography systems", [0, 1, 0, 0]),
  record("4", "ui color hierarchy", [0, 1, 0, 0]),
];

async function analyze(page: Page, text: string) {
  return page.evaluate(async (text: string) => {
    const api = (globalThis as any).chrome;
    return api.runtime.sendMessage({
      kind: "analyze-tweet",
      text,
      handle: "dev",
      id: String(Date.now()),
    });
  }, text);
}

test("the saved-topic pin persists and clears only when a topic is opened", async ({
  context,
  extensionId,
}) => {
  const setup = await openPopup(context, extensionId);
  await seedLibrary(setup, {
    records: saves,
    settings: {
      readingPauseSeconds: 1,
      keepPinVisible: true,
      minSavesForMatch: 2,
      meaningMatchPercent: 50,
      quietAfterIgnoreHours: 24,
      quietAfterClickDays: 7,
    },
  });
  await setup.close();

  await context.route("https://x.com/**", async (route) => {
    await route.fulfill({ contentType: "text/html", body: xPageHtml });
  });

  const xPage = await context.newPage();
  await xPage.goto("https://x.com/home");
  await expect(
    xPage.getByRole("button", { name: "Saved topics" }),
  ).toBeVisible();

  const helper = await openPopup(context, extensionId);
  await analyze(helper, "kubernetes scaling runtime");
  await expect(
    xPage.getByRole("button", { name: "Saved topics, 1 new" }),
  ).toBeVisible({ timeout: 10_000 });

  await analyze(helper, "ui typography systems");
  await expect(
    xPage.getByRole("button", { name: "Saved topics, 2 new" }),
  ).toBeVisible({ timeout: 10_000 });

  await xPage.reload();
  await expect(
    xPage.getByRole("button", { name: "Saved topics, 2 new" }),
  ).toBeVisible({ timeout: 10_000 });

  await xPage.getByRole("button", { name: "Saved topics, 2 new" }).click();
  await expect(xPage.getByText("Saved topics")).toBeVisible();

  const [savesPage] = await Promise.all([
    context.waitForEvent("page"),
    xPage
      .getByRole("button", { name: /kubernetes.*saved posts/ })
      .click(),
  ]);
  await savesPage.waitForURL(/saves\.html/);
  await savesPage.close();

  await expect(
    xPage.getByRole("button", { name: "Saved topics, 1 new" }),
  ).toBeVisible({ timeout: 10_000 });

  // Opening a topic starts its 7-day rest; the same topic is not re-added.
  await analyze(helper, "kubernetes scaling runtime");
  await xPage.waitForTimeout(500);
  await expect(
    xPage.getByRole("button", { name: "Saved topics, 1 new" }),
  ).toBeVisible();

  await xPage.getByRole("button", { name: "Saved topics, 1 new" }).click();
  const [uiPage] = await Promise.all([
    context.waitForEvent("page"),
    xPage.getByRole("button", { name: /typography.*saved posts/ }).click(),
  ]);
  await uiPage.waitForURL(/saves\.html/);
  await uiPage.close();

  await expect(
    xPage.getByRole("button", { name: "Saved topics" }),
  ).toBeVisible({ timeout: 10_000 });
});

test("the pin can be hidden from settings", async ({
  context,
  extensionId,
}) => {
  const setup = await openPopup(context, extensionId);
  await seedLibrary(setup, {
    records: saves,
    settings: { keepPinVisible: true },
  });
  await setup.close();

  await context.route("https://x.com/**", async (route) => {
    await route.fulfill({ contentType: "text/html", body: xPageHtml });
  });

  const xPage = await context.newPage();
  await xPage.goto("https://x.com/home");
  const pin = xPage.getByRole("button", { name: "Saved topics" });
  await expect(pin).toBeVisible();

  const helper = await openPopup(context, extensionId);
  await helper.evaluate(async () => {
    const api = (globalThis as any).chrome;
    const saved = await api.storage.local.get(["echomarkSettings"]);
    await api.storage.local.set({
      echomarkSettings: {
        ...(saved.echomarkSettings ?? {}),
        keepPinVisible: false,
      },
    });
  });
  await expect(pin).toHaveCount(0, { timeout: 10_000 });

  await helper.evaluate(async () => {
    const api = (globalThis as any).chrome;
    const saved = await api.storage.local.get(["echomarkSettings"]);
    await api.storage.local.set({
      echomarkSettings: {
        ...(saved.echomarkSettings ?? {}),
        keepPinVisible: true,
      },
    });
  });
  await expect(pin).toBeVisible({ timeout: 10_000 });
});
