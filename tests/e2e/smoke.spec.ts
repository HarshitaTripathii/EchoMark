import { expect, test } from "./fixtures";

test("loads the built extension and opens the popup", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/popup.html`);

  await expect(
    page.getByRole("heading", { name: "Your saves echo back." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Scan my saved posts" }),
  ).toBeVisible();
});
