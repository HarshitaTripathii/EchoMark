import { expect, test } from "./fixtures";
import { fastSettings, openPopup, record, seedLibrary } from "./helpers";

const xPageHtml = `<!doctype html>
<html>
  <head>
    <style>
      html, body { margin: 0; height: 100%; background: #000; color: #e7e9ea; font-family: system-ui, sans-serif; }
      article {
        position: absolute;
        top: 35%;
        left: 24px;
        right: 24px;
        min-height: 220px;
        padding: 20px;
        border: 1px solid #2f3336;
        border-radius: 16px;
      }
    </style>
  </head>
  <body>
    <article data-testid="tweet">
      <div data-testid="tweetText">Kubernetes autoscaling deep dive</div>
      <a href="/dev/status/999">open post</a>
    </article>
  </body>
</html>`;

const saves = [
  record("1", "kubernetes scaling guide", [1, 0, 0, 0]),
  record("2", "kubernetes scaling notes", [1, 0, 0, 0]),
];


async function openX(
  context: Parameters<typeof openPopup>[0],
  extensionId: string,
) {
  const setup = await openPopup(context, extensionId);
  await seedLibrary(setup, { records: saves, settings: fastSettings });
  await setup.close();

  await context.route("https://x.com/**", async (route) => {
    await route.fulfill({ contentType: "text/html", body: xPageHtml });
  });

  const xPage = await context.newPage();
  await xPage.goto("https://x.com/home");
  return xPage;
}

test("shows a reminder and opens the matching saves", async ({
  context,
  extensionId,
}) => {
  const xPage = await openX(context, extensionId);

  await expect(
    xPage.locator('[data-slot="toast-title"]', {
      hasText: "You saved 2 posts about kubernetes",
    }),
  ).toBeVisible({ timeout: 20_000 });

  const [savesPage] = await Promise.all([
    context.waitForEvent("page"),
    xPage.getByRole("button", { name: "View 2 posts" }).click(),
  ]);
  await savesPage.waitForURL(/saves\.html/);

  await expect(
    savesPage.getByRole("heading", {
      name: /Saved posts about kubernetes/i,
    }),
  ).toBeVisible();
  await expect(savesPage.getByRole("link")).toHaveCount(2);
});

test("an ignored reminder stays in the saved-topic pin", async ({
  context,
  extensionId,
}) => {
  const xPage = await openX(context, extensionId);

  await expect(
    xPage.locator('[data-slot="toast-title"]', {
      hasText: "You saved 2 posts about kubernetes",
    }),
  ).toBeVisible({ timeout: 20_000 });

  await expect(xPage.locator('[data-slot="toast-title"]')).toHaveCount(0, {
    timeout: 15_000,
  });

  const pin = xPage.getByRole("button", {
    name: "Saved topics, 1 new",
  });
  await expect(pin).toBeVisible();
  await pin.click();
  await expect(xPage.getByText("Saved topics")).toBeVisible();

  const [savesPage] = await Promise.all([
    context.waitForEvent("page"),
    xPage
      .getByRole("button", { name: /kubernetes.*saved posts/ })
      .click(),
  ]);
  await savesPage.waitForURL(/saves\.html/);
  await expect(
    savesPage.getByRole("heading", {
      name: /Saved posts about kubernetes/i,
    }),
  ).toBeVisible();
});

test("dismissing the toast still keeps the topic in the pin", async ({
  context,
  extensionId,
}) => {
  const xPage = await openX(context, extensionId);

  await expect(
    xPage.locator('[data-slot="toast-title"]', {
      hasText: "You saved 2 posts about kubernetes",
    }),
  ).toBeVisible({ timeout: 20_000 });

  await xPage
    .getByRole("button", { name: "Dismiss this reminder" })
    .click();

  await expect(
    xPage.locator('[data-slot="toast-title"]'),
  ).toHaveCount(0);
  await expect(
    xPage.getByRole("button", { name: "Saved topics, 1 new" }),
  ).toBeVisible();
});
