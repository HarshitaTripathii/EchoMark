import { expect, test } from "./fixtures";
import { openPopup, readSaves, readStorage } from "./helpers";
import { bookmarksPageHtml, bookmarksResponse } from "./bookmarks-data";

test("captures bookmark pages from X into the library", async ({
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

  const xPage = await context.newPage();
  await xPage.goto("https://x.com/i/bookmarks");

  const popup = await openPopup(context, extensionId);
  await expect
    .poll(async () => (await readSaves(popup)).length, { timeout: 20_000 })
    .toBe(2);

  const saves = await readSaves(popup);
  expect(saves.map((save) => save.id).sort()).toEqual(["101", "102"]);
  expect(
    saves.find((save) => save.id === "101"),
  ).toMatchObject({
    text: "EC2 autoscaling tips",
    authorHandle: "awscloud",
  });

  const stored = await readStorage(popup, ["echomarkLastSync"]);
  expect(typeof stored.echomarkLastSync).toBe("number");
});
