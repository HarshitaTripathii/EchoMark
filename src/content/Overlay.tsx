"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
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
import { CloseIcon, EchoMark, PinIcon } from "@/components/icons";
import { whyLine, wording } from "@/lib/format";
import {
  getToastSnapshot,
  recallMissed,
  subscribeToasts,
  toaster,
  type MissedToast,
} from "./toast-store";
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
  const [recallOpen, setRecallOpen] = useState(false);
  const hasToast = Boolean(toastState.activeId);

  useEffect(() => {
    if (toastState.missed.length === 0) setRecallOpen(false);
  }, [toastState.missed.length]);

  useEffect(() => {
    if (!hasToast) return;
    const host = document.getElementById("echomark-root");
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target || !host?.contains(target)) {
        toaster.dismiss();
      }
    };
    const onScroll = () => toaster.dismiss();
    document.addEventListener("mousedown", onPointer, true);
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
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
          maxVisible={2}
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

        {toastState.missed.length > 0 && !hasToast ? (
          <Recall
            items={toastState.missed}
            open={recallOpen}
            onToggle={() => setRecallOpen((value) => !value)}
            onOpenItem={(item) => {
              recallMissed(item);
              setRecallOpen(false);
            }}
          />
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

function Recall({
  items,
  open,
  onToggle,
  onOpenItem,
}: {
  items: MissedToast[];
  open: boolean;
  onToggle: () => void;
  onOpenItem: (item: MissedToast) => void;
}) {
  return (
    <div className="echo-recall">
      {open ? (
        <div
          className="echo-recall-panel"
          role="group"
          aria-label="Missed reminders"
        >
          <div className="echo-recall-head">
            <span>Missed reminders</span>
            <Button
              className="echo-recall-hide"
              aria-label="Hide missed reminders"
              onClick={onToggle}
            >
              <CloseIcon />
            </Button>
          </div>
          {items.map((item) => (
            <Button
              className="echo-recall-item"
              key={item.id}
              onClick={() => onOpenItem(item)}
            >
              <strong>{wording(item.match)}</strong>
              <span>
                {whyLine(item.match)} · View saved posts
              </span>
            </Button>
          ))}
        </div>
      ) : null}
      <Button
        className="echo-recall-handle"
        aria-label={`${items.length} missed ${
          items.length === 1 ? "reminder" : "reminders"
        }`}
        aria-expanded={open}
        onClick={onToggle}
      >
        <PinIcon />
        <span className="echo-recall-count">{items.length}</span>
      </Button>
    </div>
  );
}
