"use client";

import { useCallback, useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { sendMessage } from "@/lib/messages";
import type { Settings } from "@/lib/settings";
import type { LibraryOverview, SaveRecord, Topic } from "@/lib/types";
import { PopupApp } from "./PopupApp";

function usePopup() {
  const [overview, setOverview] = useState<LibraryOverview | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [nextOverview, nextSettings] = await Promise.all([
        sendMessage({ kind: "get-overview" }),
        sendMessage({ kind: "get-settings" }),
      ]);
      if (nextOverview) setOverview(nextOverview);
      if (nextSettings) setSettings(nextSettings);
    } catch {
      // The background wakes on the next poll.
    }
  }, []);

  useEffect(() => {
    let stopped = false;
    let wasRunning = false;
    refresh();

    const timer = setInterval(async () => {
      try {
        const sync = await sendMessage({ kind: "get-sync-status" });
        if (stopped || !sync) return;
        setOverview((current) =>
          current ? { ...current, sync } : current,
        );
        if (wasRunning && !sync.running) refresh();
        wasRunning = sync.running;
      } catch {
        // The background wakes on the next poll.
      }
    }, 1000);

    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [refresh]);

  useEffect(() => {
    const onChanged = (
      changes: Record<string, unknown>,
      area: string,
    ) => {
      if (area === "local" && changes.echomarkSettings) refresh();
    };
    browser.storage.onChanged.addListener(onChanged);
    return () => browser.storage.onChanged.removeListener(onChanged);
  }, [refresh]);

  const onStart = useCallback(async () => {
    await sendMessage({ kind: "start-sync" });
    window.close();
  }, []);

  const onSync = useCallback(async () => {
    await sendMessage({ kind: "start-sync" });
    window.close();
  }, []);

  const onSaveSettings = useCallback(
    async (patch: Partial<Settings>) => {
      setSettings((current) => (current ? { ...current, ...patch } : current));
      try {
        const next = await sendMessage({ kind: "save-settings", patch });
        if (next) setSettings(next);
      } catch {
        refresh();
      }
    },
    [refresh],
  );

  const onClear = useCallback(async () => {
    await sendMessage({ kind: "clear-library" });
    await refresh();
  }, [refresh]);

  const onLoadTopicTweets = useCallback(
    async (topic: Topic): Promise<SaveRecord[]> => {
      try {
        const response = await sendMessage({
          kind: "get-topic-tweets",
          topic: topic.keyword,
          kindOf: topic.kind,
        });
        return response?.tweets ?? [];
      } catch {
        return [];
      }
    },
    [],
  );

  const onOpenUrl = useCallback(async (url: string) => {
    await sendMessage({ kind: "open-url", url });
  }, []);

  return {
    overview,
    settings,
    onStart,
    onSync,
    onSaveSettings,
    onClear,
    onLoadTopicTweets,
    onOpenUrl,
  };
}

export function Popup() {
  const state = usePopup();
  return <PopupApp {...state} />;
}
