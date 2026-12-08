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
import {
  ArrowUpRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  EchoMark,
  PinIcon,
} from "@/components/icons";
import { sendMessage } from "@/lib/messages";
import { getSettings } from "@/lib/storage";
import type { MissedItem, SaveRecord, Topic } from "@/lib/types";
import {
  getToastSnapshot,
  subscribeToasts,
  toaster,
} from "./toast-store";
import {
  clearMissed,
  getMissedSnapshot,
  openMissed,
  refreshMissed,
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
  const [keepPin, setKeepPin] = useState(true);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selected, setSelected] = useState<Topic | null>(null);
  const [posts, setPosts] = useState<SaveRecord[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const hasToast = Boolean(toastState.activeId);
  const missedCount = missed.items.length;
  const showPin = keepPin || missedCount > 0;

  useEffect(() => {
    let cancelled = false;
    getSettings()
      .then((settings) => {
        if (!cancelled) setKeepPin(settings.keepPinVisible);
      })
      .catch(() => {});
    const onChanged = (
      changes: Record<string, unknown>,
      area: string,
    ) => {
      if (area !== "local") return;
      if (changes.echomarkSettings) {
        getSettings()
          .then((settings) => {
            if (!cancelled) setKeepPin(settings.keepPinVisible);
          })
          .catch(() => {});
      }
      if (changes.echomarkClearAt) {
        setPanelOpen(false);
        setSelected(null);
        setPosts([]);
        setTopics([]);
        void clearMissed();
      }
    };
    browser.storage.onChanged.addListener(onChanged);
    return () => {
      cancelled = true;
      browser.storage.onChanged.removeListener(onChanged);
    };
  }, []);

  useEffect(() => {
    if (!showPin && panelOpen) setPanelOpen(false);
  }, [showPin, panelOpen]);

  useEffect(() => {
    if (hasToast && panelOpen) setPanelOpen(false);
  }, [hasToast, panelOpen]);

  useEffect(() => {
    if (!panelOpen) return;
    void refreshMissed();
    let cancelled = false;
    sendMessage({ kind: "get-overview" })
      .then((overview) => {
        if (!cancelled) setTopics(overview?.topics ?? []);
      })
      .catch(() => {
        if (!cancelled) setTopics([]);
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

  const openTopic = (topic: Topic) => {
    setSelected(topic);
    setPosts([]);
    setLoadingPosts(true);
    sendMessage({
      kind: "get-topic-tweets",
      topic: topic.keyword,
      kindOf: topic.kind,
    })
      .then((reply) => setPosts(reply?.tweets ?? []))
      .catch(() => setPosts([]))
      .finally(() => setLoadingPosts(false));
  };

  const openPost = async (post: SaveRecord) => {
    if (!selected) return;
    await sendMessage({
      kind: "mark-topic-opened",
      topic: selected.keyword,
      kindOf: selected.kind,
    }).catch(() => {});
    await sendMessage({ kind: "open-url", url: post.url }).catch(() => {});
  };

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
                <ToastTitle />
                <ToastClose aria-label="Dismiss this reminder">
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

        {showPin ? (
          <div className="echo-recall">
            {panelOpen ? (
              <div
                className="echo-recall-panel"
                role="group"
                aria-label="Saved posts"
              >
                <div className="echo-recall-head">
                  <span>Saved posts</span>
                  <Button
                    className="echo-recall-hide"
                    aria-label="Close saved posts"
                    onClick={() => setPanelOpen(false)}
                  >
                    <CloseIcon />
                  </Button>
                </div>

                {missedCount > 0 ? (
                  <section className="echo-inbox-section">
                    <div className="echo-section-label">Missed</div>
                    {missed.items.map((item) => (
                      <MissedRow
                        key={item.id}
                        item={item}
                        onOpen={() => {
                          void openMissed(item);
                          setPanelOpen(false);
                        }}
                      />
                    ))}
                  </section>
                ) : null}

                <section className="echo-inbox-section">
                  <div className="echo-section-label">Visit Post</div>

                  {selected ? (
                    <>
                      <div className="echo-topic-head">
                        <Button
                          className="echo-back"
                          aria-label="Back to topics"
                          onClick={() => {
                            setSelected(null);
                            setPosts([]);
                          }}
                        >
                          <ChevronLeftIcon />
                        </Button>
                        <span>{labelOf(selected)}</span>
                      </div>
                      {loadingPosts ? (
                        <div className="echo-inbox-empty">Loading…</div>
                      ) : posts.length === 0 ? (
                        <div className="echo-inbox-empty">
                          No saved posts here yet.
                        </div>
                      ) : (
                        posts.map((post) => (
                          <Button
                            className="echo-post-row"
                            key={post.id}
                            aria-label={`Open post by @${post.authorHandle}`}
                            onClick={() => void openPost(post)}
                          >
                            <span className="echo-post-text">
                              {oneLine(post.text)}
                            </span>
                            <ArrowUpRightIcon className="echo-post-arrow" />
                          </Button>
                        ))
                      )}
                    </>
                  ) : topics.length === 0 ? (
                    <div className="echo-inbox-empty">
                      No saved posts yet.
                    </div>
                  ) : (
                    topics.map((topic) => (
                      <Button
                        className="echo-topic-row"
                        key={`${topic.kind}:${topic.keyword}`}
                        aria-label={`Visit ${labelOf(topic)}`}
                        onClick={() => openTopic(topic)}
                      >
                        <span className="echo-topic-name">
                          {labelOf(topic)}
                        </span>
                        <ChevronRightIcon className="echo-topic-arrow" />
                      </Button>
                    ))
                  )}
                </section>
              </div>
            ) : null}

            <Button
              className="echo-recall-handle"
              data-empty={missedCount === 0}
              aria-label={`Saved posts${missedCount > 0 ? `, ${missedCount} missed` : ""}`}
              aria-expanded={panelOpen}
              onClick={() => setPanelOpen((value) => !value)}
            >
              <PinIcon />
              {missedCount > 0 ? (
                <span className="echo-recall-count">{missedCount}</span>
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

function MissedRow({
  item,
  onOpen,
}: {
  item: MissedItem;
  onOpen: () => void;
}) {
  return (
    <Button
      className="echo-missed-row"
      aria-label={`Open saved post: ${item.title}`}
      onClick={onOpen}
    >
      <span className="echo-missed-title">{item.title}</span>
      <ArrowUpRightIcon className="echo-missed-arrow" />
    </Button>
  );
}

function labelOf(topic: Pick<Topic, "keyword" | "kind">): string {
  return topic.kind === "author" ? `@${topic.keyword}` : topic.keyword;
}

function oneLine(text: string): string {
  const compact = text.replace(/\s+/g, " ").trim();
  return compact.length > 76 ? `${compact.slice(0, 73).trimEnd()}…` : compact;
}
