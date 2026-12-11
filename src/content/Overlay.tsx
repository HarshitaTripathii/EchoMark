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
  ToastRegion,
  ToastTitle,
} from "@ui-sdk/react/toast";
import { CloseIcon, EchoMark } from "@/components/icons";
import type { MissedItem } from "@/lib/types";
import { getToastSnapshot, subscribeToasts, toaster } from "./toast-store";
import {
  clearMissed,
  getMissedSnapshot,
  MISSED_TTL_MS,
  openMissed,
  subscribeMissed,
} from "./missed-store";
import {
  dismissCelebration,
  getSyncSnapshot,
  subscribeSync,
} from "./sync-store";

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
  const missed = useSyncExternalStore(
    subscribeMissed,
    getMissedSnapshot,
    getMissedSnapshot,
  );
  const [panelOpen, setPanelOpen] = useState(false);
  const [now, setNow] = useState(Date.now());
  const hasToast = Boolean(toastState.activeId);
  const missedCount = missed.items.length;

  useEffect(() => {
    const onChanged = (
      changes: Record<string, unknown>,
      area: string,
    ) => {
      if (area !== "local") return;
      if (changes.echomarkClearAt) {
        setPanelOpen(false);
        void clearMissed();
      }
    };
    browser.storage.onChanged.addListener(onChanged);
    return () => browser.storage.onChanged.removeListener(onChanged);
  }, []);

  useEffect(() => {
    if (missedCount === 0 && panelOpen) setPanelOpen(false);
  }, [missedCount, panelOpen]);

  useEffect(() => {
    if (hasToast && panelOpen) setPanelOpen(false);
  }, [hasToast, panelOpen]);

  useEffect(() => {
    if (missedCount === 0) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, [missedCount]);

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

  return (
    <>
      <div className="echo-overlay">
        <ToastRegion
          toaster={toaster}
          side="bottom"
          align="end"
          maxVisible={1}
          shortcut={null}
          aria-label="EchoMark notifications"
        >
          {() => (
            <Toast className="echo-toast">
              <div className="echo-toast-top">
                <span className="echo-toast-mark">
                  <EchoMark />
                </span>
                <ToastTitle />
                <ToastClose aria-label="Dismiss">
                  <CloseIcon />
                </ToastClose>
              </div>
              <ToastAction />
            </Toast>
          )}
        </ToastRegion>

        {sync.running && !hasToast ? (
          <div className="echo-sync-pill" role="status">
            <span className="spinner" aria-hidden="true" />
            <span>Syncing — {sync.count} posts</span>
          </div>
        ) : null}

        {missedCount > 0 ? (
          <div className="echo-recall">
            {panelOpen ? (
              <div className="echo-recall-panel" role="group" aria-label="Inbox">
                <div className="echo-recall-head">
                  <span>Inbox</span>
                  <span className="echo-recall-window">24h window</span>
                </div>
                <div className="echo-recall-list">
                  {missed.items.map((item) => (
                    <InboxRow
                      key={item.id}
                      item={item}
                      now={now}
                      onOpen={() => {
                        setPanelOpen(false);
                        void openMissed(item);
                      }}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            <Button
              className="echo-recall-handle"
              data-open={panelOpen}
              aria-label={`Inbox${missedCount > 0 ? `, ${missedCount} missed` : ""}`}
              aria-expanded={panelOpen}
              onClick={() => setPanelOpen((value) => !value)}
            >
              {panelOpen ? (
                <svg
                  className="echo-fillet"
                  viewBox="0 0 13 13"
                  aria-hidden="true"
                >
                  <path
                    d="M0 0H13V13H12.5A12 12 0 0 0 0.5 0.5H0Z"
                    fill="var(--echo-bg)"
                  />
                  <path
                    d="M0 0.5H0.5A12 12 0 0 1 12.5 12.5V13"
                    fill="none"
                    stroke="var(--echo-line)"
                    strokeWidth="1"
                  />
                </svg>
              ) : null}
              <EchoMark />
              <span>Inbox</span>
              <span className="echo-recall-count">{missedCount}</span>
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
            saved, we'll bring it back.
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

function InboxRow({
  item,
  now,
  onOpen,
}: {
  item: MissedItem;
  now: number;
  onOpen: () => void;
}) {
  const remaining = Math.max(0, item.expiresAt - now);
  const hours = Math.max(1, Math.ceil(remaining / 3_600_000));
  const percent = Math.max(0, Math.min(1, remaining / MISSED_TTL_MS)) * 100;

  return (
    <Button
      className="echo-inbox-item"
      aria-label={`Open saved post: ${item.title}`}
      onClick={onOpen}
    >
      <span className="echo-inbox-item-top">
        <span className="echo-inbox-item-title">{item.title}</span>
        <span className="echo-inbox-item-hours">{hours}h</span>
      </span>
      <span className="echo-inbox-decay">
        <span
          className="echo-inbox-decay-bar"
          style={{ width: `${percent}%` }}
        />
      </span>
    </Button>
  );
}
