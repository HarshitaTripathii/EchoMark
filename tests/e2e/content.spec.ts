import { expect, test } from "./fixtures";

const homeHtml = `<!doctype html>
<html>
  <body>
    <h1>Home</h1>
    <script>
      let attempts = 0;
      const timer = setInterval(() => {
        fetch("/i/api/graphql/test-hash/CreateBookmark", { method: "POST" })
          .then((response) => response.json())
          .catch(() => {});
        if (++attempts >= 3) clearInterval(timer);
      }, 100);
    </script>
  </body>
</html>`;

test("bookmark actions outside a sync do not show the syncing pill", async ({
  context,
}) => {
  await context.route("https://x.com/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/i/api/")) {
      await route.fulfill({ json: { data: {} } });
      return;
    }
    await route.fulfill({ contentType: "text/html", body: homeHtml });
  });

  const page = await context.newPage();
  await page.goto("https://x.com/home");
  await page.waitForTimeout(2000);

  await expect(page.locator(".echo-sync-pill")).toHaveCount(0);
});
