import { browser } from "wxt/browser";
import {
  applyFrequency,
  DEFAULT_SETTINGS,
  mergeSettings,
  type Settings,
} from "./settings";

const SETTINGS_KEY = "echomarkSettings";

export async function getSettings(): Promise<Settings> {
  const saved = await browser.storage.local.get(SETTINGS_KEY);
  return mergeSettings(saved[SETTINGS_KEY] as Partial<Settings> | undefined);
}

export async function saveSettings(
  patch: Partial<Settings>,
): Promise<Settings> {
  const merged = mergeSettings({ ...(await getSettings()), ...patch });
  const next = patch.reminderFrequency ? applyFrequency(merged) : merged;
  await browser.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}

export async function ensureSettings(): Promise<Settings> {
  const saved = await browser.storage.local.get(SETTINGS_KEY);
  if (saved[SETTINGS_KEY]) return getSettings();
  await browser.storage.local.set({ [SETTINGS_KEY]: DEFAULT_SETTINGS });
  return DEFAULT_SETTINGS;
}

export async function getStoredValue<T>(
  key: string,
  fallback: T,
): Promise<T> {
  const saved = await browser.storage.local.get(key);
  return (saved[key] as T | undefined) ?? fallback;
}

export async function setStoredValue<T>(key: string, value: T): Promise<void> {
  await browser.storage.local.set({ [key]: value });
}
