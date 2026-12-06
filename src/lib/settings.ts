export type ReminderFrequency = "rare" | "balanced" | "often";

export type Settings = {
  readingPauseSeconds: number;
  remindersEnabled: boolean;
  reminderFrequency: ReminderFrequency;
  maxToastsPerSession: number;
  minGapBetweenToastsMinutes: number;
  toastsPerTopicPerSession: number;
  quietAfterIgnoreHours: number;
  quietAfterClickDays: number;
  toastLifetimeSeconds: number;
  syncPauseMs: number;
  syncMaxPages: number;
  syncMaxMinutes: number;
  syncCheckEveryMs: number;
  topicMinTweetsForDisplay: number;
  clusterSimilarityPercent: number;
  conceptMatchPercent: number;
  topicsShownInPopup: number;
  meaningMatchPercent: number;
  minSavesForMatch: number;
  recallHandleSeconds: number;
  uiRightOffsetPx: number;
};

export const DEFAULT_SETTINGS: Settings = {
  readingPauseSeconds: 5,
  remindersEnabled: true,
  reminderFrequency: "balanced",
  maxToastsPerSession: 3,
  minGapBetweenToastsMinutes: 10,
  toastsPerTopicPerSession: 1,
  quietAfterIgnoreHours: 24,
  quietAfterClickDays: 7,
  toastLifetimeSeconds: 8,
  syncPauseMs: 2000,
  syncMaxPages: 40,
  syncMaxMinutes: 5,
  syncCheckEveryMs: 3000,
  topicMinTweetsForDisplay: 2,
  clusterSimilarityPercent: 50,
  conceptMatchPercent: 42,
  topicsShownInPopup: 10,
  meaningMatchPercent: 45,
  minSavesForMatch: 2,
  recallHandleSeconds: 60,
  uiRightOffsetPx: 104,
};

const FREQUENCY: Record<
  ReminderFrequency,
  Pick<
    Settings,
    | "maxToastsPerSession"
    | "minGapBetweenToastsMinutes"
    | "toastsPerTopicPerSession"
  >
> = {
  rare: {
    maxToastsPerSession: 1,
    minGapBetweenToastsMinutes: 30,
    toastsPerTopicPerSession: 1,
  },
  balanced: {
    maxToastsPerSession: 3,
    minGapBetweenToastsMinutes: 10,
    toastsPerTopicPerSession: 1,
  },
  often: {
    maxToastsPerSession: 8,
    minGapBetweenToastsMinutes: 3,
    toastsPerTopicPerSession: 2,
  },
};

export function mergeSettings(
  partial: Partial<Settings> | null | undefined,
): Settings {
  const merged = { ...DEFAULT_SETTINGS, ...(partial ?? {}) };
  const frequency = FREQUENCY[merged.reminderFrequency];
  if (frequency) Object.assign(merged, frequency);
  return merged;
}

export const SETTINGS = DEFAULT_SETTINGS;
