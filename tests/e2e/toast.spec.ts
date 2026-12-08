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

test("shows a one-line reminder and opens the saved tweet", async ({
  context,
  extensionId,
}) => {
  const xPage = await openX(context, extensionId);
  const pageCount = context.pages().length;
  const pinTopBefore = await xPage.evaluate(() => {
    const shadow = document.getElementById("echomark-root")?.shadowRoot;
    const pin = shadow?.querySelector(".echo-recall-handle");
    return pin?.getBoundingClientRect().top ?? 0;
  });

  await expect(
    xPage.locator('[data-slot="toast-title"]', {
      hasText: "Saved post: kubernetes",
    }),
  ).toBeVisible({ timeout: 20_000 });
  await xPage.waitForTimeout(350);

  const layout = await xPage.evaluate(() => {
    const shadow = document.getElementById("echomark-root")?.shadowRoot;
    const toast = shadow?.querySelector(".echo-toast");
    const pin = shadow?.querySelector(".echo-recall-handle");
    return {
      toast: toast?.getBoundingClientRect().toJSON(),
      pin: pin?.getBoundingClientRect().toJSON(),
    };
  });
  expect(layout.pin!.top).toBeCloseTo(pinTopBefore, 0);
  expect(layout.toast!.bottom).toBeLessThanOrEqual(layout.pin!.top);

  await xPage.getByRole("button", { name: "View post" }).click();
  await xPage.waitForURL(/\/status\/\d+/);
  expect(context.pages()).toHaveLength(pageCount);

  await xPage.goBack();
  await expect(
    xPage.getByRole("button", { name: /Saved posts/ }),
  ).toBeVisible();
});

test("an ignored reminder waits in the pin for five minutes", async ({
  context,
  extensionId,
}) => {
  const xPage = await openX(context, extensionId);
  const pageCount = context.pages().length;
  const pinTopBefore = await xPage.evaluate(() => {
    const shadow = document.getElementById("echomark-root")?.shadowRoot;
    const pin = shadow?.querySelector(".echo-recall-handle");
    return pin?.getBoundingClientRect().top ?? 0;
  });

  await expect(
    xPage.locator('[data-slot="toast-title"]', {
      hasText: "Saved post: kubernetes",
    }),
  ).toBeVisible({ timeout: 20_000 });
  await xPage.waitForTimeout(350);

  const layout = await xPage.evaluate(() => {
    const shadow = document.getElementById("echomark-root")?.shadowRoot;
    const toast = shadow?.querySelector(".echo-toast");
    const pin = shadow?.querySelector(".echo-recall-handle");
    return {
      toast: toast?.getBoundingClientRect().toJSON(),
      pin: pin?.getBoundingClientRect().toJSON(),
    };
  });
  expect(layout.pin!.top).toBeCloseTo(pinTopBefore, 0);
  expect(layout.toast!.bottom).toBeLessThanOrEqual(layout.pin!.top);

  await expect(xPage.locator('[data-slot="toast-title"]')).toHaveCount(0, {
    timeout: 15_000,
  });

  const pin = xPage.getByRole("button", {
    name: "Saved posts, 1 missed",
  });
  await expect(pin).toBeVisible();
  await pin.click();
  await expect(xPage.getByText("Missed")).toBeVisible();
  await expect(xPage.getByText("Visit Post")).toBeVisible();

  await xPage
    .getByRole("button", { name: /Open saved post: Saved post:/ })
    .click();
  await xPage.waitForURL(/\/status\/\d+/);
  expect(context.pages()).toHaveLength(pageCount);

  await xPage.goBack();
  await expect(
    xPage.getByRole("button", { name: /Saved posts/ }),
  ).toBeVisible();
});

test("dismissing with the cross does not add a missed reminder", async ({
  context,
  extensionId,
}) => {
  const xPage = await openX(context, extensionId);

  await expect(
    xPage.locator('[data-slot="toast-title"]', {
      hasText: "Saved post: kubernetes",
    }),
  ).toBeVisible({ timeout: 20_000 });

  await xPage
    .getByRole("button", { name: "Dismiss this reminder" })
    .click();

  await expect(
    xPage.locator('[data-slot="toast-title"]'),
  ).toHaveCount(0);
  await expect(
    xPage.getByRole("button", { name: "Saved posts" }),
  ).toBeVisible();
});
