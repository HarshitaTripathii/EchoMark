"use client";

import { useState } from "react";
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@ui-sdk/react/accordion";
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog";
import { Button } from "@ui-sdk/react/button";
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@ui-sdk/react/field";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  EchoMark,
  TrashIcon,
} from "@/components/icons";
import { relativeTime } from "@/lib/format";
import type { Settings } from "@/lib/settings";
import type { LibraryOverview } from "@/lib/types";

export type PopupAppProps = {
  overview: LibraryOverview | null;
  settings: Settings | null;
  onStart: () => void | Promise<void>;
  onSync: () => void | Promise<void>;
  onSaveSettings: (patch: Partial<Settings>) => void | Promise<void>;
  onClear: () => void | Promise<void>;
  onOpenTopic: (topic: { keyword: string; kind: string }) => void;
};

const FREQUENCIES = [
  { value: "rare", label: "Rare" },
  { value: "balanced", label: "Balanced" },
  { value: "often", label: "Often" },
];

const PAUSES = [
  { value: "3", label: "3s" },
  { value: "5", label: "5s" },
  { value: "8", label: "8s" },
];

export function PopupApp({
  overview,
  settings,
  onStart,
  onSync,
  onSaveSettings,
  onClear,
  onOpenTopic,
}: PopupAppProps) {
  const [showAllTopics, setShowAllTopics] = useState(false);

  if (!overview) {
    return (
      <main className="popup" aria-busy="true">
        <Header />
        <div className="first-run">
          <h1>Reading your library…</h1>
        </div>
      </main>
    );
  }

  const hasLibrary = overview.count > 0;
  const topics = showAllTopics ? overview.topics : overview.topics.slice(0, 6);

  return (
    <main className="popup">
      <Header version={overview.version} />

      {!hasLibrary ? (
        <section className="first-run">
          <h1>Your saves echo back.</h1>
          <p>
            Scan your X bookmarks once. While you scroll, EchoMark quietly
            reminds you of what you already saved about the topic in front of
            you.
          </p>
          <Button
            className="echo-primary start-action"
            aria-label="Scan my saved posts"
            onClick={onStart}
            pendingAnnouncement="Opening your saved posts"
          >
            <span data-show="idle">Scan my saved posts</span>
            <span data-show="pending">Opening your saves…</span>
          </Button>
          <p className="fine-print">
            About a minute · Nothing leaves this browser
          </p>
        </section>
      ) : (
        <>
          <section aria-label="Your library">
            <div className="library">
              <span className="library-count">{overview.count}</span>
              <span className="library-label">saved posts</span>
            </div>
            <div className="library-meta">
              <span>{relativeTime(overview.lastSyncAt)}</span>
              <span className="dot" />
              <span>
                {overview.topicCount}{" "}
                {overview.topicCount === 1 ? "topic" : "topics"}
              </span>
            </div>
          </section>

          <div className="sync-row">
            <div
              className="sync-status"
              data-running={overview.sync.running}
              aria-live="polite"
            >
              {overview.sync.running ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  <span>Syncing — {overview.sync.count} posts</span>
                </>
              ) : (
                <span>Ready when you scroll X</span>
              )}
            </div>
            <Button
              className="echo-ghost"
              onClick={onSync}
              pendingAnnouncement="Opening your bookmarks"
            >
              Sync now
            </Button>
          </div>

          <section aria-labelledby="topics-heading">
            <div className="section-head">
              <h2 id="topics-heading">Your topics</h2>
              {overview.topics.length > 6 && !showAllTopics ? (
                <span>{overview.topics.length}</span>
              ) : null}
            </div>

            {overview.topics.length === 0 ? (
              <p className="empty-note">
                Save a few posts on the same subject and your topics will
                appear here.
              </p>
            ) : (
              <>
                <ul className="topic-list">
                  {topics.map((topic) => {
                    const label =
                      topic.kind === "author" ? `@${topic.keyword}` : topic.keyword;
                    return (
                      <li key={`${topic.kind}:${topic.keyword}`}>
                        <Button
                          className="topic-row"
                          aria-label={`Open ${label}, ${topic.count} saved ${topic.count === 1 ? "post" : "posts"}`}
                          onClick={() =>
                            onOpenTopic({
                              keyword: topic.keyword,
                              kind: topic.kind,
                            })
                          }
                        >
                          <span className="topic-name">{label}</span>
                          <span className="topic-count">{topic.count}</span>
                          <ChevronRightIcon className="topic-chevron" />
                        </Button>
                      </li>
                    );
                  })}
                </ul>
                {overview.topics.length > 6 ? (
                  <Button
                    className="echo-ghost topic-more"
                    onClick={() => setShowAllTopics((value) => !value)}
                  >
                    {showAllTopics
                      ? "Show fewer topics"
                      : `Show all ${overview.topics.length} topics`}
                  </Button>
                ) : null}
              </>
            )}
          </section>

          {settings ? (
            <SettingsPanel
              settings={settings}
              version={overview.version}
              onSaveSettings={onSaveSettings}
              onClear={onClear}
            />
          ) : null}
        </>
      )}
    </main>
  );
}

function Header({ version }: { version?: string }) {
  return (
    <header className="popup-head">
      <div className="brand">
        <span className="mark">
          <EchoMark />
        </span>
        EchoMark
      </div>
      <span className="head-note privacy-line">
        <span className="lock" />
        Private
      </span>
      {version ? <span className="visually-hidden">Version {version}</span> : null}
    </header>
  );
}

function SettingsPanel({
  settings,
  version,
  onSaveSettings,
  onClear,
}: {
  settings: Settings;
  version: string;
  onSaveSettings: (patch: Partial<Settings>) => void | Promise<void>;
  onClear: () => void | Promise<void>;
}) {
  return (
    <Accordion className="settings" aria-label="EchoMark settings">
      <AccordionItem value="settings">
        <AccordionHeader>
          <AccordionTrigger>
            Settings
            <ChevronDownIcon aria-hidden="true" />
          </AccordionTrigger>
        </AccordionHeader>
        <AccordionPanel>
          <Field className="setting">
            <div className="setting-inline">
              <div className="setting-copy">
                <FieldLabel>Reminders while scrolling</FieldLabel>
                <FieldDescription>
                  Show a small note when a post matches something you saved.
                </FieldDescription>
              </div>
              <Switch
                checked={settings.remindersEnabled}
                onCheckedChange={(checked) =>
                  onSaveSettings({ remindersEnabled: checked })
                }
              >
                <SwitchThumb />
              </Switch>
            </div>
          </Field>

          <Field className="setting">
            <div className="setting-inline">
              <div className="setting-copy">
                <FieldLabel>Keep pin on screen</FieldLabel>
                <FieldDescription>
                  Keep your saved-topic pin visible while you scroll.
                </FieldDescription>
              </div>
              <Switch
                checked={settings.keepPinVisible}
                onCheckedChange={(checked) =>
                  onSaveSettings({ keepPinVisible: checked })
                }
              >
                <SwitchThumb />
              </Switch>
            </div>
          </Field>

          <Field className="setting">
            <FieldLabel>Reminder frequency</FieldLabel>
            <SegmentedControl
              value={settings.reminderFrequency}
              onValueChange={(value) => {
                if (value) {
                  onSaveSettings({
                    reminderFrequency: value as Settings["reminderFrequency"],
                  });
                }
              }}
            >
              <SegmentedControlIndicator />
              {FREQUENCIES.map((option) => (
                <SegmentedControlItem key={option.value} value={option.value}>
                  {option.label}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          </Field>

          <Field className="setting">
            <FieldLabel>Reading pause</FieldLabel>
            <SegmentedControl
              value={String(settings.readingPauseSeconds)}
              onValueChange={(value) => {
                if (value) {
                  onSaveSettings({ readingPauseSeconds: Number(value) });
                }
              }}
            >
              <SegmentedControlIndicator />
              {PAUSES.map((option) => (
                <SegmentedControlItem key={option.value} value={option.value}>
                  {option.label}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
            <FieldDescription>
              How long you rest on a post before EchoMark reads it.
            </FieldDescription>
          </Field>

          <AlertDialog>
            <AlertDialogTrigger className="echo-ghost setting-clear">
              <TrashIcon aria-hidden="true" />
              Clear library
            </AlertDialogTrigger>
            <AlertDialogBackdrop />
            <AlertDialogContent>
              <AlertDialogTitle>Clear your library?</AlertDialogTitle>
              <AlertDialogDescription>
                EchoMark will forget every saved post. Your bookmarks on X stay
                untouched, and you can scan again anytime.
              </AlertDialogDescription>
              <div className="dialog-actions">
                <AlertDialogClose className="echo-quiet">
                  Keep library
                </AlertDialogClose>
                <AlertDialogClose
                  className="echo-danger"
                  value="confirm"
                  data-agent-confirm="Deletes every saved post EchoMark has stored"
                  action={onClear}
                >
                  Clear everything
                </AlertDialogClose>
              </div>
            </AlertDialogContent>
          </AlertDialog>

          <div className="settings-footer">
            <span className="privacy-line">
              <span className="lock" />
              Local only
            </span>
            <span>v{version}</span>
          </div>
        </AccordionPanel>
      </AccordionItem>
    </Accordion>
  );
}
