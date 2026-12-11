export type ReminderFrequency = "rare" | "balanced" | "often";
export type EmailStatus = "idle" | "pending" | "confirmed" | "paused";

export type Settings = {
  readingPauseSeconds: number;
  remindersEnabled: boolean;
  emailEnabled: boolean;
  emailAddress: string;
  emailStatus: EmailStatus;
  emailPromptDismissed: boolean;
  reminderFrequency: ReminderFrequency;
  minGapBetweenToastsMinutes: number;
  quietAfterIgnoreHours: number;
  quietAfterClickDays: number;
  toastLifetimeSeconds: number;
  syncPauseMs: number;
  syncMaxPages: number;
  syncMaxMinutes: number;
  syncCheckEveryMs: number;
  topicMinTweetsForDisplay: number;
  clusterSimilarityPercent: number;
  conceptBucketPercent: number;
  conceptMatchPercent: number;
  topicsShownInPopup: number;
  meaningMatchPercent: number;
  minSavesForMatch: number;
  uiRightOffsetPx: number;
};

export const DEFAULT_SETTINGS: Settings = {
  readingPauseSeconds: 5,
  remindersEnabled: true,
  emailEnabled: true,
  emailAddress: "",
  emailStatus: "idle",
  emailPromptDismissed: false,
  reminderFrequency: "balanced",
  minGapBetweenToastsMinutes: 3,
  quietAfterIgnoreHours: 24,
  quietAfterClickDays: 7,
  toastLifetimeSeconds: 8,
  syncPauseMs: 2000,
  syncMaxPages: 40,
  syncMaxMinutes: 5,
  syncCheckEveryMs: 3000,
  topicMinTweetsForDisplay: 2,
  clusterSimilarityPercent: 50,
  conceptBucketPercent: 24,
  conceptMatchPercent: 42,
  topicsShownInPopup: 10,
  meaningMatchPercent: 50,
  minSavesForMatch: 2,
  uiRightOffsetPx: 104,
};

const FREQUENCY: Record<
  ReminderFrequency,
  Pick<Settings, "minGapBetweenToastsMinutes">
> = {
  rare: { minGapBetweenToastsMinutes: 5 },
  balanced: { minGapBetweenToastsMinutes: 3 },
  often: { minGapBetweenToastsMinutes: 1 },
};

export function mergeSettings(
  partial: Partial<Settings> | null | undefined,
): Settings {
  return { ...DEFAULT_SETTINGS, ...(partial ?? {}) };
}

export function applyFrequency(settings: Settings): Settings {
  const preset = FREQUENCY[settings.reminderFrequency];
  return preset ? { ...settings, ...preset } : settings;
}
