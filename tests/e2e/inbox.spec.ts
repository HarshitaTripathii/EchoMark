import { expect, test } from "./fixtures";
import { openPopup } from "./helpers";

const xPageHtml = `<!doctype html>
<html>
  <body style="margin:0;background:#000">
    <main style="height:100vh"></main>
  </body>
</html>`;

async function openX(
  context: Parameters<typeof openPopup>[0],
  extensionId: string,
) {
  await context.route("https://x.com/**", async (route) => {
    await route.fulfill({ contentType: "text/html", body: xPageHtml });
  });
  const xPage = await context.newPage();
  await xPage.goto("https://x.com/home");
  return xPage;
}

test("the inbox handler hides when nothing is missed", async ({
  context,
  extensionId,
}) => {
  const setup = await openPopup(context, extensionId);
  await setup.close();

  const xPage = await openX(context, extensionId);
  await expect(
    xPage.getByRole("button", { name: /Inbox/ }),
  ).toHaveCount(0);
});

test("the inbox handler opens a saved post and then disappears", async ({
  context,
  extensionId,
}) => {
  const setup = await openPopup(context, extensionId);
  await setup.evaluate(async () => {
    const api = (globalThis as any).chrome;
    const now = Date.now();
    await api.storage.local.set({
      echomarkMissed: [
        {
          id: "missed-test-1",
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

  const xPage = await openX(context, extensionId);
  const pageCount = context.pages().length;
  const inbox = xPage.getByRole("button", { name: "Inbox, 1 missed" });
  await expect(inbox).toBeVisible();

  await inbox.click();
  await expect(xPage.getByRole("group", { name: "Inbox" })).toBeVisible();
  await expect(xPage.getByText("24h window")).toBeVisible();
  await expect(
    xPage.getByRole("button", { name: /Open saved post: Saved post:/ }),
  ).toBeVisible();

  await xPage
    .getByRole("button", { name: /Open saved post: Saved post:/ })
    .click();
  await xPage.waitForURL(/\/status\/\d+/);
  expect(context.pages()).toHaveLength(pageCount);

  await xPage.goBack();
  await expect(
    xPage.getByRole("button", { name: /Inbox/ }),
  ).toHaveCount(0);
});
