"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
  createAlertDialogController,
} from "@ui-sdk/react/alert-dialog";
import { Button } from "@ui-sdk/react/button";
import { Field, FieldDescription, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import {
  Tabs,
  TabsIndicator,
  TabsList,
  TabsPanel,
  TabsTab,
  TabsTabIcon,
} from "@ui-sdk/react/tabs";
import {
  ArrowUpRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EchoMark,
  HomeIcon,
  SettingsGearIcon,
  TopicsGridIcon,
} from "@/components/icons";
import { relativeTime } from "@/lib/format";
import type { Settings } from "@/lib/settings";
import type { LibraryOverview, SaveRecord, Topic } from "@/lib/types";

export type PopupAppProps = {
  overview: LibraryOverview | null;
  settings: Settings | null;
  onStart: () => void | Promise<void>;
  onSync: () => void | Promise<void>;
  onSaveSettings: (patch: Partial<Settings>) => void | Promise<void>;
  onClear: () => void | Promise<void>;
  onLoadTopicTweets?: (topic: Topic) => Promise<SaveRecord[]>;
  onOpenUrl?: (url: string) => void | Promise<void>;
};

type PopupTab = "home" | "topics" | "settings";

const SITE_URL = "https://echomark.harshita.xyz";

function topicLabel(topic: Topic): string {
  return topic.kind === "author" ? `@${topic.keyword}` : topic.keyword;
}

export function PopupApp({
  overview,
  settings,
  onStart,
  onSync,
  onSaveSettings,
  onClear,
  onLoadTopicTweets,
  onOpenUrl,
}: PopupAppProps) {
  const [tab, setTab] = useState<PopupTab>("home");
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);
  const [topicPosts, setTopicPosts] = useState<SaveRecord[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [emailDraft, setEmailDraft] = useState("");
  const [emailError, setEmailError] = useState("");
  const [clearOpen, setClearOpen] = useState(false);
  const [clearDialog] = useState(() => createAlertDialogController());

  useEffect(() => {
    if (!overview || overview.count === 0) {
      setSelectedTopic(null);
      setTopicPosts([]);
    }
  }, [overview?.count]);

  useEffect(() => {
    if (!selectedTopic || !onLoadTopicTweets) {
      setTopicPosts([]);
      setLoadingPosts(false);
      return;
    }
    let cancelled = false;
    setLoadingPosts(true);
    onLoadTopicTweets(selectedTopic)
      .then((records) => {
        if (!cancelled) {
          setTopicPosts(records);
          setLoadingPosts(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTopicPosts([]);
          setLoadingPosts(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedTopic, onLoadTopicTweets]);

  if (!overview) {
    return (
      <main className="popup-shell popup-loading" aria-busy="true">
        <div className="brand-row">
          <span className="mark">
            <EchoMark />
          </span>
          <span className="brand-name">EchoMark</span>
        </div>
        <p className="loading-note">Reading your library…</p>
      </main>
    );
  }

  const hasLibrary = overview.count > 0;
  const syncing = overview.sync.running;

  const handleTabChange = (next: string | null) => {
    if (next === "home" || next === "topics" || next === "settings") {
      setTab(next);
      if (next !== "topics") setSelectedTopic(null);
    }
  };

  const handleClear = async () => {
    await onClear();
    setSelectedTopic(null);
    setTopicPosts([]);
    setTab("home");
  };

  const handleEmailSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = emailDraft.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setEmailError("Enter a valid email address.");
      return;
    }
    setEmailError("");
    setEmailDraft("");
    void onSaveSettings({
      emailEnabled: true,
      emailAddress: cleaned,
      emailStatus: "pending",
    });
  };

  const clearTitle =
    overview.count === 1
      ? "Clear 1 saved post?"
      : `Clear ${overview.count} saved posts?`;

  return (
    <main className="popup-shell" data-modal-open={clearOpen}>
      <Tabs
        className="popup-tabs"
        orientation="vertical"
        value={tab}
        onValueChange={handleTabChange}
      >
        <TabsList className="popup-rail" aria-label="Popup sections">
          <TabsIndicator className="rail-indicator" />
          <TabsTab className="rail-tab" value="home" aria-label="Home">
            <TabsTabIcon>
              <HomeIcon />
            </TabsTabIcon>
          </TabsTab>
          <TabsTab className="rail-tab" value="topics" aria-label="Topics">
            <TabsTabIcon>
              <TopicsGridIcon />
            </TabsTabIcon>
          </TabsTab>
          <TabsTab
            className="rail-tab rail-tab-bottom"
            value="settings"
            aria-label="Settings"
          >
            <TabsTabIcon>
              <SettingsGearIcon />
            </TabsTabIcon>
          </TabsTab>
        </TabsList>

        <div className="popup-stage">
          <TabsPanel className="stage-panel" value="home">
            <header className="brand-row">
              <span className="mark">
                <EchoMark />
              </span>
              <h1 className="brand-name">EchoMark</h1>
            </header>

            {!hasLibrary ? (
              <section className="obs-card">
                <p className="card-heading">Import your X bookmarks once.</p>
                <p className="card-sub">
                  EchoMark groups them locally and surfaces matches as you
                  scroll.
                </p>
              </section>
            ) : settings ? (
              <section className="obs-card">
                <Field className="remind-field">
                  <div className="setting-inline">
                    <FieldLabel className="card-heading">
                      Remind me on X
                    </FieldLabel>
                    <Switch
                      checked={settings.remindersEnabled}
                      onCheckedChange={(checked) =>
                        onSaveSettings({ remindersEnabled: checked })
                      }
                    >
                      <SwitchThumb />
                    </Switch>
                  </div>
                  <FieldDescription className="card-sub">
                    {settings.remindersEnabled
                      ? "Shows matching X bookmarks as you scroll."
                      : "Paused. Your library stays safe."}
                  </FieldDescription>
                </Field>
              </section>
            ) : null}

            <section className="obs-card lib-card" aria-label="Your library">
              {hasLibrary ? (
                <Button
                  className="lib-door"
                  aria-label="Your library"
                  onClick={() => {
                    setSelectedTopic(null);
                    setTab("topics");
                  }}
                >
                  <span className="lib-num">{overview.count}</span>
                  <span className="lib-link">
                    Your library
                    <ChevronRightIcon className="row-chev" />
                  </span>
                  <span className="lib-meta" aria-live="polite">
                    {syncing
                      ? `Syncing — ${overview.sync.count} posts`
                      : relativeTime(overview.lastSyncAt)}
                  </span>
                </Button>
              ) : (
                <div className="lib-door lib-door-static">
                  <span className="lib-num lib-num-empty">0</span>
                  <span className="lib-link lib-link-empty">
                    No saved posts yet
                  </span>
                  <span className="lib-meta">
                    {syncing
                      ? `Syncing — ${overview.sync.count} posts`
                      : "Not synced yet"}
                  </span>
                </div>
              )}

              <Button
                className={`echo-well ${!hasLibrary ? "is-import" : ""}`}
                data-phase={syncing ? "syncing" : "idle"}
                aria-label={hasLibrary ? "Sync now" : "Scan my saved posts"}
                onClick={hasLibrary ? onSync : onStart}
                pendingAnnouncement={
                  hasLibrary
                    ? "Opening your bookmarks"
                    : "Opening your saved posts"
                }
              >
                <svg
                  className="well-svg"
                  viewBox="0 0 76 76"
                  aria-hidden="true"
                >
                  <circle
                    cx="38"
                    cy="38"
                    r="36"
                    fill="none"
                    stroke="rgba(56, 108, 208, 0.16)"
                    strokeWidth="1.8"
                  />
                  <circle
                    className="well-arc"
                    cx="38"
                    cy="38"
                    r="36"
                    data-syncing={syncing}
                  />
                </svg>
                <span className="iw" aria-hidden="true" />
                <span className="iw iw2" aria-hidden="true" />
                <span className="iw iw3" aria-hidden="true" />
                <span className="well-label">
                  {syncing
                    ? `${overview.sync.count}`
                    : hasLibrary
                      ? "Sync"
                      : "Import"}
                </span>
              </Button>
            </section>
          </TabsPanel>

          <TabsPanel className="stage-panel" value="topics">
            {!hasLibrary ? (
              <>
                <div className="panel-head">
                  <h2 className="panel-title">Your topics</h2>
                </div>
                <div className="obs-card empty-box">
                  <div className="empty-ic" aria-hidden="true">
                    <TopicsGridIcon />
                  </div>
                  <p className="empty-title">No topics yet</p>
                  <p className="empty-desc">
                    Scan your X bookmarks to group your saved posts by topic.
                  </p>
                  <Button
                    className="btn-sapphire cta-btn"
                    aria-label="Scan bookmarks"
                    onClick={onStart}
                    pendingAnnouncement="Opening your saved posts"
                  >
                    Scan bookmarks
                  </Button>
                </div>
              </>
            ) : selectedTopic ? (
              <>
                <div className="panel-head">
                  <Button
                    className="back-btn"
                    aria-label="Back to topics"
                    onClick={() => setSelectedTopic(null)}
                  >
                    <ChevronLeftIcon />
                    <span>{topicLabel(selectedTopic)}</span>
                  </Button>
                  <span className="panel-meta">
                    {selectedTopic.count}{" "}
                    {selectedTopic.count === 1 ? "post" : "posts"}
                  </span>
                </div>

                {loadingPosts ? (
                  <div className="obs-card empty-box empty-box-compact">
                    <p className="empty-desc">Loading saved posts…</p>
                  </div>
                ) : topicPosts.length === 0 ? (
                  <div className="obs-card empty-box empty-box-compact">
                    <p className="empty-desc">
                      No saved posts found for this topic.
                    </p>
                  </div>
                ) : (
                  <div className="obs-list scroll-list">
                    {topicPosts.map((post) => (
                      <Button
                        key={post.id}
                        className="list-row post-row"
                        aria-label={`Open post by @${post.authorHandle}`}
                        onClick={() => onOpenUrl?.(post.url)}
                      >
                        <span className="post-copy">
                          <span className="row-title">
                            {post.text.trim() || post.url}
                          </span>
                          <span className="post-author">
                            @{post.authorHandle} · Open on X
                          </span>
                        </span>
                        <ArrowUpRightIcon className="row-ext" />
                      </Button>
                    ))}
                  </div>
                )}

                <div className="stage-foot">
                  <span>Opens directly on x.com</span>
                </div>
              </>
            ) : (
              <>
                <div className="panel-head">
                  <h2 className="panel-title">Your topics</h2>
                  {overview.topics.length > 0 ? (
                    <span className="count-pill">{overview.topics.length}</span>
                  ) : null}
                </div>

                {overview.topics.length === 0 ? (
                  <div className="obs-card empty-box empty-box-compact">
                    <p className="empty-desc">
                      Save a few posts on the same subject and your topics will
                      appear here.
                    </p>
                  </div>
                ) : (
                  <div className="obs-list scroll-list">
                    {overview.topics.map((topic) => {
                      const label = topicLabel(topic);
                      return (
                        <Button
                          key={`${topic.kind}:${topic.keyword}`}
                          className="list-row"
                          aria-label={`Open ${label}`}
                          onClick={() => setSelectedTopic(topic)}
                        >
                          <span className="row-title row-title-bold">
                            {label}
                          </span>
                          <span className="row-right">
                            <span className="row-meta">{topic.count}</span>
                            <ChevronRightIcon className="row-chev" />
                          </span>
                        </Button>
                      );
                    })}
                  </div>
                )}

                <div className="stage-foot">
                  <span>
                    {overview.count} saved{" "}
                    {overview.count === 1 ? "post" : "posts"} ·{" "}
                    {overview.topicCount}{" "}
                    {overview.topicCount === 1 ? "topic" : "topics"}
                  </span>
                </div>
              </>
            )}
          </TabsPanel>

          <TabsPanel className="stage-panel" value="settings">
            <div className="panel-head">
              <h2 className="panel-title">Settings</h2>
            </div>

            {settings ? (
              <section className="obs-card">
                <Field className="remind-field">
                  <div className="setting-inline">
                    <FieldLabel className="card-heading">
                      X bookmarks by email
                    </FieldLabel>
                    <Switch
                      checked={settings.emailEnabled}
                      onCheckedChange={(checked) =>
                        onSaveSettings({
                          emailEnabled: checked,
                          ...(!checked ? { emailStatus: "idle" } : {}),
                        })
                      }
                    >
                      <SwitchThumb />
                    </Switch>
                  </div>
                  <FieldDescription className="card-sub">
                    {emailStatusSummary(settings)}
                  </FieldDescription>
                </Field>

                {settings.emailEnabled && settings.emailStatus === "idle" ? (
                  <form className="mail-form" onSubmit={handleEmailSubmit}>
                    <Input
                      className="mail-inp"
                      type="email"
                      placeholder="you@example.com"
                      aria-label="Email address"
                      value={emailDraft}
                      onValueChange={(value) => {
                        setEmailDraft(value);
                        if (emailError) setEmailError("");
                      }}
                    />
                    <Button className="btn-sapphire mail-go" type="submit">
                      Turn on
                    </Button>
                  </form>
                ) : null}

                {settings.emailEnabled && settings.emailStatus !== "idle" ? (
                  <div
                    className={`mail-actions ${
                      settings.emailStatus === "pending" ? "is-single" : ""
                    }`}
                  >
                    {settings.emailStatus === "paused" ? (
                      <Button
                        className="btn-sub btn-sub-pri"
                        onClick={() =>
                          onSaveSettings({ emailStatus: "confirmed" })
                        }
                      >
                        Resume
                      </Button>
                    ) : settings.emailStatus === "confirmed" ? (
                      <Button
                        className="btn-sub"
                        onClick={() =>
                          onSaveSettings({ emailStatus: "paused" })
                        }
                      >
                        Pause 30 days
                      </Button>
                    ) : null}
                    <Button
                      className="btn-sub"
                      onClick={() => {
                        setEmailDraft(settings.emailAddress);
                        void onSaveSettings({ emailStatus: "idle" });
                      }}
                    >
                      Change email
                    </Button>
                  </div>
                ) : null}

                {emailError ? (
                  <p className="mail-error" role="alert">
                    {emailError}
                  </p>
                ) : null}
              </section>
            ) : null}

            <div className="obs-list">
              <Button
                className="list-row"
                onClick={() => onOpenUrl?.(SITE_URL)}
              >
                <span className="row-title">How EchoMark works</span>
                <ArrowUpRightIcon className="row-ext" />
              </Button>

              <AlertDialogTrigger
                controller={clearDialog}
                className="list-row row-danger"
                disabled={!hasLibrary}
                aria-label="Clear library"
              >
                <span className="row-title row-title-inherit">
                  Clear library
                </span>
                <span className="row-meta">{overview.count} saved</span>
              </AlertDialogTrigger>
            </div>

            <div className="stage-foot">
              <span>
                {settings?.emailEnabled && settings.emailStatus === "confirmed"
                  ? "Local library + email"
                  : "Local library"}
              </span>
            </div>
          </TabsPanel>
        </div>
      </Tabs>

      <AlertDialog
        controller={clearDialog}
        open={clearOpen}
        onOpenChange={setClearOpen}
      >
        <AlertDialogBackdrop />
        <AlertDialogContent className="clear-dialog-sq">
          <AlertDialogTitle>{clearTitle}</AlertDialogTitle>
          <AlertDialogDescription>
            Deletes your local library and topics. Your X bookmarks stay
            untouched.
          </AlertDialogDescription>
          <div className="dialog-actions-stack">
            <AlertDialogClose
              className="echo-modal-danger"
              value="confirm"
              data-agent-confirm="Deletes every saved post EchoMark has stored"
              action={handleClear}
            >
              Clear library
            </AlertDialogClose>
            <AlertDialogClose className="echo-modal-keep">
              Keep library
            </AlertDialogClose>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

function emailStatusSummary(settings: Settings): string {
  if (!settings.emailEnabled) return "Off · No emails will be sent.";
  if (settings.emailStatus === "pending") {
    return `Check ${settings.emailAddress} to confirm.`;
  }
  if (settings.emailStatus === "confirmed") {
    return `On · ${settings.emailAddress}`;
  }
  if (settings.emailStatus === "paused") {
    return `Paused for 30 days · ${settings.emailAddress}`;
  }
  return "On · Add your email to start.";
}
