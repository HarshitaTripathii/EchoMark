import { expect, test } from "./fixtures";
import { openPopup, readStorage, seedLibrary } from "./helpers";

test("one rest per topic, and no global daily cap", async ({
  context,
  extensionId,
}) => {
  const page = await openPopup(context, extensionId);
  await seedLibrary(page, {
    settings: {
      remindersEnabled: true,
      minGapBetweenToastsMinutes: 0,
      quietAfterIgnoreHours: 24,
      quietAfterClickDays: 7,
    },
  });

  const request = (topic: string) =>
    page.evaluate(async (topic: string) => {
      const api = (globalThis as any).chrome;
      return api.runtime.sendMessage({
        kind: "toast-request",
        topic,
        kindOf: "meaning",
      });
    }, topic);

  expect(await request("aws")).toMatchObject({ allowed: true });
  expect(await request("aws")).toMatchObject({
    allowed: false,
    reason: "sleeping",
  });
  expect(await request("backend")).toMatchObject({ allowed: true });
  expect(await request("design")).toMatchObject({ allowed: true });

  const afterShow = await readStorage(page, ["echomarkQuiet"]);
  const awsUntil =
    (afterShow.echomarkQuiet as Record<string, number>)["meaning:aws"] ?? 0;
  expect(awsUntil - Date.now()).toBeGreaterThan(23 * 3_600_000);

  await page.evaluate(async () => {
    const api = (globalThis as any).chrome;
    return api.runtime.sendMessage({
      kind: "mark-topic-opened",
      topic: "backend",
      kindOf: "meaning",
    });
  });

  const afterOpen = await readStorage(page, ["echomarkQuiet"]);
  const backendUntil =
    (afterOpen.echomarkQuiet as Record<string, number>)["meaning:backend"] ?? 0;
  expect(backendUntil - Date.now()).toBeGreaterThan(6 * 86_400_000);
  expect(await request("backend")).toMatchObject({
    allowed: false,
    reason: "sleeping",
  });
});
