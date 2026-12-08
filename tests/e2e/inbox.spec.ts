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

test("Visit Post browses topics and saved posts in the panel", async ({
  context,
  extensionId,
}) => {
  const setup = await openPopup(context, extensionId);
  await seedLibrary(setup, {
    records: saves,
    settings: { keepPinVisible: true, minSavesForMatch: 2 },
  });
  await setup.close();

  await context.route("https://x.com/**", async (route) => {
    await route.fulfill({ contentType: "text/html", body: xPageHtml });
  });

  const xPage = await context.newPage();
  await xPage.goto("https://x.com/home");
  const pageCount = context.pages().length;
  const pin = xPage.getByRole("button", { name: "Saved posts" });
  await expect(pin).toBeVisible();

  await pin.click();
  await expect(xPage.getByText("Visit Post")).toBeVisible();

  await xPage
    .getByRole("button", { name: /Visit kubernetes/ })
    .click();
  await expect(
    xPage.getByRole("button", { name: "Back to topics" }),
  ).toBeVisible();

  await xPage
    .getByRole("button", { name: /Open post by @/ })
    .first()
    .click();
  await xPage.waitForURL(/\/status\/\d+/);
  expect(context.pages()).toHaveLength(pageCount);

  await xPage.goBack();
  await expect(
    xPage.getByRole("button", { name: "Saved posts" }),
  ).toBeVisible();
  await xPage.getByRole("button", { name: "Saved posts" }).click();
  await expect(
    xPage.getByRole("button", { name: /Visit typography/ }),
  ).toBeVisible();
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
  const pageCount = context.pages().length;
  const pin = xPage.getByRole("button", { name: "Saved posts" });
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
