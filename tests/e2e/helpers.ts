import type { BrowserContext, Page } from "@playwright/test";
import type { SaveRecord } from "../../src/lib/types";

export function extensionUrl(extensionId: string, path: string): string {
  return `chrome-extension://${extensionId}/${path.replace(/^\//, "")}`;
}

export async function openPopup(
  context: BrowserContext,
  extensionId: string,
): Promise<Page> {
  const page = await context.newPage();
  await page.goto(extensionUrl(extensionId, "popup.html"));
  await page.locator(".library-count, .first-run h1").first().waitFor();
  return page;
}

type SeedOptions = {
  settings?: Record<string, unknown>;
  records?: SaveRecord[];
};

export async function seedLibrary(
  page: Page,
  { settings, records = [] }: SeedOptions,
): Promise<void> {
  if (records.length > 0) {
    await page.evaluate(async (saves) => {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("echomark");
        request.onupgradeneeded = () => {
          const database = request.result;
          if (!database.objectStoreNames.contains("saves")) {
            database.createObjectStore("saves", { keyPath: "id" });
          }
        };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const database = request.result;
          const transaction = database.transaction("saves", "readwrite");
          const store = transaction.objectStore("saves");
          for (const save of saves) store.put(save);
          transaction.oncomplete = () => {
            database.close();
            resolve();
          };
          transaction.onerror = () => reject(transaction.error);
        };
      });
    }, records);
  }

  if (settings) {
    await page.evaluate(async (nextSettings) => {
      const api = (globalThis as any).chrome;
      await api.storage.local.set({ echomarkSettings: nextSettings });
    }, settings);
  }
}

export async function readStorage(
  page: Page,
  keys: string[],
): Promise<Record<string, unknown>> {
  return page.evaluate(async (wanted) => {
    const api = (globalThis as any).chrome;
    return api.storage.local.get(wanted);
  }, keys);
}

export async function readSaves(page: Page): Promise<SaveRecord[]> {
  return page.evaluate(async () => {
    return new Promise<SaveRecord[]>((resolve, reject) => {
      const request = indexedDB.open("echomark");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const database = request.result;
        const transaction = database.transaction("saves", "readonly");
        const all = transaction.objectStore("saves").getAll();
        all.onsuccess = () => {
          database.close();
          resolve(all.result as SaveRecord[]);
        };
        all.onerror = () => reject(all.error);
      };
    });
  });
}

export function record(
  id: string,
  text: string,
  embedding: number[],
  authorHandle = `dev-${id}`,
  authorName = "Dev",
): SaveRecord {
  return {
    id,
    text,
    embedding,
    authorHandle,
    authorName,
    createdAt: "",
    url: `https://x.com/${authorHandle}/status/${id}`,
    savedAt: Date.now(),
  };
}

export const fastSettings = {
  readingPauseSeconds: 1,
  reminderFrequency: "often",
  toastLifetimeSeconds: 2,
  minSavesForMatch: 2,
  meaningMatchPercent: 45,
  quietAfterIgnoreHours: 0,
  quietAfterClickDays: 0,
};
