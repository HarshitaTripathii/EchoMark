import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PopupApp, type PopupAppProps } from "@/entrypoints/popup/PopupApp";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import type { LibraryOverview, Topic } from "@/lib/types";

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

function overview(partial: Partial<LibraryOverview> = {}): LibraryOverview {
  return {
    count: 12,
    topicCount: topics.length,
    lastSyncAt: Date.now() - 5 * 60_000,
    topics,
    sync: { running: false, count: 0 },
    version: "1.0.0",
    ...partial,
  };
}

function props(
  partial: Partial<PopupAppProps> = {},
): PopupAppProps {
  return {
    overview: overview(),
    settings: DEFAULT_SETTINGS,
    onStart: vi.fn(),
    onSync: vi.fn(),
    onSaveSettings: vi.fn(),
    onClear: vi.fn(),
    onOpenTopic: vi.fn(),
    ...partial,
  };
}

describe("PopupApp", () => {
  it("shows one honest action on the first run", () => {
    render(
      <PopupApp
        {...props({
          overview: overview({ count: 0, topicCount: 0, topics: [] }),
        })}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Your saves echo back." }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Scan my saved posts" }),
    ).toBeInTheDocument();
  });

  it("puts the library and topics first once saves exist", () => {
    render(<PopupApp {...props()} />);
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("saved posts")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Open Kubernetes/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Open @awscloud/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sync now" }),
    ).toBeInTheDocument();
  });

  it("asks the background to open a topic", async () => {
    const onOpenTopic = vi.fn();
    const user = userEvent.setup();
    render(<PopupApp {...props({ onOpenTopic })} />);

    await user.click(screen.getByRole("button", { name: /Open Kubernetes/ }));

    expect(onOpenTopic).toHaveBeenCalledWith({
      keyword: "Kubernetes",
      kind: "meaning",
    });
  });

  it("saves settings from the collapsed settings panel", async () => {
    const onSaveSettings = vi.fn();
    const user = userEvent.setup();
    render(<PopupApp {...props({ onSaveSettings })} />);

    await user.click(screen.getByRole("button", { name: "Settings" }));

    await user.click(
      screen.getByRole("switch", { name: "Reminders while scrolling" }),
    );
    expect(onSaveSettings).toHaveBeenCalledWith({ remindersEnabled: false });

    await user.click(screen.getByRole("radio", { name: "Rare" }));
    expect(onSaveSettings).toHaveBeenCalledWith({
      reminderFrequency: "rare",
    });
  });

  it("asks before clearing the library", async () => {
    const onClear = vi.fn();
    const user = userEvent.setup();
    render(<PopupApp {...props({ onClear })} />);

    await user.click(screen.getByRole("button", { name: "Settings" }));
    await user.click(screen.getByRole("button", { name: "Clear library" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByText("Clear your library?"),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: "Clear everything" }),
    );
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("does not show a scan button once a library exists", () => {
    render(<PopupApp {...props()} />);
    expect(
      screen.queryByRole("button", { name: "Scan my saved posts" }),
    ).not.toBeInTheDocument();
  });
});
