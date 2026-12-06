import path from "node:path";
import {
  test as base,
  chromium,
  type BrowserContext,
} from "@playwright/test";

type Fixtures = {
  context: BrowserContext;
  extensionId: string;
};

export const test = base.extend<Fixtures>({
  context: async ({}, use) => {
    const extensionPath =
      process.env.EXTENSION_PATH ??
      path.resolve(process.cwd(), ".output/chrome-mv3");
    const context = await chromium.launchPersistentContext("", {
      channel: "chromium",
      headless: true,
      args: [
        `--disable-extensions-except=${extensionPath}`,
        `--load-extension=${extensionPath}`,
      ],
    });
    await use(context);
    await context.close();
  },

  extensionId: async ({ context }, use) => {
    let worker = context.serviceWorkers()[0];
    if (!worker) {
      worker = await context.waitForEvent("serviceworker", {
        timeout: 20_000,
      });
    }
    await use(new URL(worker.url()).host);
  },
});

export { expect } from "@playwright/test";
