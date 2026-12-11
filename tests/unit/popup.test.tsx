import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PopupApp, type PopupAppProps } from "@/entrypoints/popup/PopupApp";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import type { LibraryOverview, SaveRecord, Topic } from "@/lib/types";

const topics: Topic[] = [
  {
    keyword: "Kubernetes",
    kind: "meaning",
    count: 7,
    tweetIds: ["1", "2"],
    keywords: ["kubernetes"],
  },
  {
    keyword: "awscloud",
    kind: "author",
    count: 4,
    tweetIds: ["3"],
    keywords: ["awscloud"],
  },
];

const topicTweets: SaveRecord[] = [
  {
    id: "1",
    text: "Kubernetes pod autoscaling guide",
    authorHandle: "alexxu",
    authorName: "Alex Xu",
    createdAt: "2026-01-01",
    url: "https://x.com/alexxu/status/1",
    savedAt: Date.now(),
  },
];

function overview(partial: Partial<LibraryOverview> = {}): LibraryOverview {
  return {
    count: 12,
    topicCount: topics.length,
    lastSyncAt: Date.now() - 2 * 86_400_000,
    topics,
    sync: { running: false, count: 0 },
    version: "1.0.0",
    ...partial,
  };
}

function props(partial: Partial<PopupAppProps> = {}): PopupAppProps {
  return {
    overview: overview(),
    settings: DEFAULT_SETTINGS,
    onStart: vi.fn(),
    onSync: vi.fn(),
    onSaveSettings: vi.fn(),
    onClear: vi.fn(),
    onLoadTopicTweets: vi.fn().mockResolvedValue(topicTweets),
    onOpenUrl: vi.fn(),
    ...partial,
  };
}

describe("PopupApp", () => {
  it("shows the first-run import state and empty topics when library is empty", async () => {
    const user = userEvent.setup();
    render(
      <PopupApp
        {...props({
          overview: overview({
            count: 0,
            topicCount: 0,
            lastSyncAt: null,
            topics: [],
          }),
        })}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "EchoMark" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/echo back/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Scan my saved posts" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Topics" }));
    expect(screen.getByText("No topics yet")).toBeInTheDocument();
    expect(screen.queryByText("0")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Scan bookmarks" }),
    ).toBeInTheDocument();
  });

  it("shows Remind me on X, live relative sync time, and keeps email in Settings only", () => {
    render(<PopupApp {...props()} />);
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("Synced 2 days ago")).toBeInTheDocument();
    expect(
      screen.getByText("Shows matching X bookmarks as you scroll."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sync now" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("X bookmarks by email"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/echo back/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Scan my saved posts" }),
    ).not.toBeInTheDocument();
  });

  it("shows paused copy when Remind me on X is turned off", () => {
    render(
      <PopupApp
        {...props({
          settings: { ...DEFAULT_SETTINGS, remindersEnabled: false },
        })}
      />,
    );
    expect(
      screen.getByText("Paused. Your library stays safe."),
    ).toBeInTheDocument();
  });

  it("navigates Topics and opens direct X post links", async () => {
    const onOpenUrl = vi.fn();
    const user = userEvent.setup();
    render(<PopupApp {...props({ onOpenUrl })} />);

    await user.click(screen.getByRole("button", { name: "Your library" }));
    expect(screen.getByText("Kubernetes")).toBeInTheDocument();
    expect(screen.getByText("@awscloud")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Open Kubernetes" }));
    const postBtn = await screen.findByRole("button", {
      name: "Open post by @alexxu",
    });
    await user.click(postBtn);
    expect(onOpenUrl).toHaveBeenCalledWith("https://x.com/alexxu/status/1");
  });

  it("saves reminder on Home and X bookmarks by email inside Settings", async () => {
    const onSaveSettings = vi.fn();
    const user = userEvent.setup();
    render(<PopupApp {...props({ onSaveSettings })} />);

    await user.click(screen.getByRole("switch", { name: "Remind me on X" }));
    expect(onSaveSettings).toHaveBeenCalledWith({ remindersEnabled: false });

    await user.click(screen.getByRole("tab", { name: "Settings" }));
    await user.type(
      screen.getByRole("textbox", { name: "Email address" }),
      "arya216@gmail.com",
    );
    await user.click(screen.getByRole("button", { name: "Turn on" }));
    expect(onSaveSettings).toHaveBeenCalledWith({
      emailEnabled: true,
      emailAddress: "arya216@gmail.com",
      emailStatus: "pending",
    });
  });

  it("asks in a compact confirmation dialog before clearing the library", async () => {
    const onClear = vi.fn();
    const user = userEvent.setup();
    render(<PopupApp {...props({ onClear })} />);

    await user.click(screen.getByRole("tab", { name: "Settings" }));
    expect(screen.queryByText("v1.0.0")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear library" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(dialog.querySelector("svg")).toBeNull();
    expect(
      within(dialog).getByText("Clear 12 saved posts?"),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: "Clear library" }),
    );
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
