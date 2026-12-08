"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { browser } from "wxt/browser";
import { Button } from "@ui-sdk/react/button";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import {
  Toast,
  ToastAction,
  ToastClose,
  ToastDescription,
  ToastRegion,
  ToastTitle,
} from "@ui-sdk/react/toast";
import {
  ChevronRightIcon,
  CloseIcon,
  EchoMark,
  PinIcon,
} from "@/components/icons";
import { sendMessage } from "@/lib/messages";
import { topicKey } from "@/lib/format";
import type { InboxItem, Topic } from "@/lib/types";
import {
  getToastSnapshot,
  subscribeToasts,
  toaster,
} from "./toast-store";
import {
  getInboxSnapshot,
  openInboxItem,
  openTopic,
  refreshInbox,
  subscribeInbox,
} from "./inbox-store";
import {
  dismissCelebration,
  getSyncSnapshot,
  subscribeSync,
} from "./sync-store";

type Row = {
  key: string;
  keyword: string;
  kind: "meaning" | "author";
  label: string;
  count: number;
  isNew: boolean;
  item?: InboxItem;
};

export function Overlay() {
  const toastState = useSyncExternalStore(
    subscribeToasts,
    getToastSnapshot,
    getToastSnapshot,
  );
  const sync = useSyncExternalStore(
    subscribeSync,
    getSyncSnapshot,
    getSyncSnapshot,
  );
  const inbox = useSyncExternalStore(
    subscribeInbox,
    getInboxSnapshot,
    getInboxSnapshot,
  );
  const [panelOpen, setPanelOpen] = useState(false);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loadingTopics, setLoadingTopics] = useState(false);
  const hasToast = Boolean(toastState.activeId);
  const newCount = inbox.items.length;
  const showPin = inbox.keepPinVisible || newCount > 0;

  useEffect(() => {
    if (!showPin && panelOpen) setPanelOpen(false);
  }, [showPin, panelOpen]);

  useEffect(() => {
    const onChanged = (
      changes: Record<string, unknown>,
      area: string,
    ) => {
      if (area === "local" && changes.echomarkClearAt) {
        setPanelOpen(false);
        setTopics([]);
      }
    };
    browser.storage.onChanged.addListener(onChanged);
    return () => browser.storage.onChanged.removeListener(onChanged);
  }, []);

  useEffect(() => {
    if (hasToast && panelOpen) setPanelOpen(false);
  }, [hasToast, panelOpen]);

  useEffect(() => {
    if (!panelOpen) return;
    void refreshInbox();
    let cancelled = false;
    setLoadingTopics(true);
    sendMessage({ kind: "get-overview" })
      .then((overview) => {
        if (!cancelled) setTopics(overview?.topics ?? []);
      })
      .catch(() => {
        if (!cancelled) setTopics([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingTopics(false);
      });
    return () => {
      cancelled = true;
    };
  }, [panelOpen]);

  useEffect(() => {
    if (!panelOpen) return;
    const host = document.getElementById("echomark-root");
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target || !host?.contains(target)) setPanelOpen(false);
    };
    document.addEventListener("mousedown", onPointer, true);
    return () => document.removeEventListener("mousedown", onPointer, true);
  }, [panelOpen]);

  useEffect(() => {
    if (!hasToast) return;
    const host = document.getElementById("echomark-root");
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target || !host?.contains(target)) toaster.dismiss();
    };
    const onScroll = () => toaster.dismiss();
    document.addEventListener("mousedown", onPointer, true);
    window.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    return () => {
      document.removeEventListener("mousedown", onPointer, true);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [hasToast]);

  const rows = buildRows(topics, inbox.items);

  return (
    <>
      <div className="echo-overlay">
        <ToastRegion
          toaster={toaster}
          side="bottom"
          align="end"
          maxVisible={1}
          shortcut={null}
          aria-label="EchoMark reminders"
        >
          {() => (
            <Toast className="echo-toast">
              <div className="echo-toast-top">
                <span className="echo-toast-mark">
                  <EchoMark />
                </span>
                <div className="echo-toast-copy">
                  <ToastTitle />
                  <ToastDescription />
                </div>
                <ToastClose aria-label="Dismiss this reminder">
                  <CloseIcon />
                </ToastClose>
              </div>
              <div className="echo-toast-actions">
                <ToastAction />
              </div>
            </Toast>
          )}
        </ToastRegion>

        {sync.running && !hasToast ? (
          <div className="echo-sync-pill" role="status">
            <span className="spinner" aria-hidden="true" />
            <span>Syncing — {sync.count} posts</span>
          </div>
        ) : null}

        {showPin ? (
          <div className="echo-recall">
            {panelOpen ? (
              <div
                className="echo-recall-panel"
                role="group"
                aria-label="Saved topics"
              >
                <div className="echo-recall-head">
                  <span>Saved topics</span>
                  <Button
                    className="echo-recall-hide"
                    aria-label="Close saved topics"
                    onClick={() => setPanelOpen(false)}
                  >
                    <CloseIcon />
                  </Button>
                </div>

                {loadingTopics && rows.length === 0 ? (
                  <div className="echo-inbox-empty">Loading your saves…</div>
                ) : rows.length === 0 ? (
                  <div className="echo-inbox-empty">
                    No saved topics yet.
                  </div>
                ) : (
                  rows.map((row) => (
                    <Button
                      className="echo-inbox-row"
                      key={row.key}
                      aria-label={`${row.label}, ${row.count} saved ${
                        row.count === 1 ? "post" : "posts"
                      }${row.isNew ? ", new" : ""}`}
                      onClick={() => {
                        if (row.item) openInboxItem(row.item);
                        else openTopic(row.keyword, row.kind);
                        setPanelOpen(false);
                      }}
                    >
                      {row.isNew ? (
                        <span className="echo-new-dot" aria-hidden="true" />
                      ) : null}
                      <span className="echo-inbox-name">{row.label}</span>
                      <span className="echo-inbox-count">{row.count}</span>
                      <ChevronRightIcon className="echo-inbox-chevron" />
                    </Button>
                  ))
                )}
              </div>
            ) : null}

            <Button
              className="echo-recall-handle"
              data-empty={newCount === 0}
              data-toast={hasToast}
              aria-label={`Saved topics${newCount > 0 ? `, ${newCount} new` : ""}`}
              aria-expanded={panelOpen}
              onClick={() => setPanelOpen((value) => !value)}
            >
              <PinIcon />
              {newCount > 0 ? (
                <span className="echo-recall-count">{newCount}</span>
              ) : null}
            </Button>
          </div>
        ) : null}
      </div>

      <Dialog
        open={sync.celebration !== null}
        onOpenChange={(open) => {
          if (!open) dismissCelebration();
        }}
      >
        <DialogBackdrop className="echo-celebration-backdrop" />
        <DialogContent className="echo-celebration-card">
          <span className="echo-celebration-mark">
            <EchoMark />
          </span>
          <DialogTitle className="echo-celebration-title">
            You're all set.
          </DialogTitle>
          <DialogDescription className="echo-celebration-text">
            {(sync.celebration ?? 0) === 1
              ? "1 saved post"
              : `${sync.celebration ?? 0} saved posts`}{" "}
            quietly organized. Go scroll — when you cross something you've
            saved, we'll remind you.
          </DialogDescription>
          <DialogClose
            className="echo-celebration-action"
            onClick={() => {
              dismissCelebration();
              window.setTimeout(
                () => window.location.assign("https://x.com/home"),
                0,
              );
            }}
          >
            Start scrolling
          </DialogClose>
        </DialogContent>
      </Dialog>
    </>
  );
}

function buildRows(topics: Topic[], items: InboxItem[]): Row[] {
  const byKey = new Map<string, Row>();
  const newKeys = new Set(items.map((item) => item.key));

  for (const topic of topics) {
    const key = topicKey(topic);
    byKey.set(key, {
      key,
      keyword: topic.keyword,
      kind: topic.kind,
      label: topic.kind === "author" ? `@${topic.keyword}` : topic.keyword,
      count: topic.count,
      isNew: newKeys.has(key),
    });
  }

  for (const item of items) {
    const existing = byKey.get(item.key);
    if (existing) {
      existing.isNew = true;
      existing.item = item;
      continue;
    }
    byKey.set(item.key, {
      key: item.key,
      keyword: item.keyword,
      kind: item.kind,
      label: item.kind === "author" ? `@${item.keyword}` : item.keyword,
      count: item.count,
      isNew: true,
      item,
    });
  }

  return [...byKey.values()].sort(
    (a, b) =>
      Number(b.isNew) - Number(a.isNew) ||
      b.count - a.count ||
      a.label.localeCompare(b.label),
  );
}
