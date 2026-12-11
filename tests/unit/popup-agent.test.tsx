import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { PopupApp } from "@/entrypoints/popup/PopupApp";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import type { LibraryOverview } from "@/lib/types";

const overviewData: LibraryOverview = {
  count: 12,
  topicCount: 2,
  lastSyncAt: Date.now(),
  topics: [
    {
      keyword: "Kubernetes",
      kind: "meaning",
      count: 7,
      tweetIds: ["1"],
      keywords: ["kubernetes"],
    },
    {
      keyword: "awscloud",
      kind: "author",
      count: 4,
      tweetIds: ["2"],
      keywords: ["awscloud"],
    },
  ],
  sync: { running: false, count: 0 },
  version: "1.0.0",
};

describe("agent bridge", () => {
  it("an agent can find and change every popup control by name", async () => {
    const agent = createAgent();
    const onSaveSettings = vi.fn();
    const user = userEvent.setup();

    function Harness() {
      const [settings, setSettings] = useState(DEFAULT_SETTINGS);
      return (
        <PopupApp
          overview={overviewData}
          settings={settings}
          onStart={vi.fn()}
          onSync={vi.fn()}
          onSaveSettings={(patch) => {
            onSaveSettings(patch);
            setSettings((current) => ({ ...current, ...patch }));
          }}
          onClear={vi.fn()}
          onLoadTopicTweets={vi.fn().mockResolvedValue([])}
          onOpenUrl={vi.fn()}
        />
      );
    }

    render(<Harness />);

    const homeComponents = agent
      .snapshot()
      .filter(
        (entry) =>
          !entry.offPage &&
          entry.component !== "more" &&
          entry.component !== "closed",
      );
    for (const entry of homeComponents) {
      expect(
        entry.label,
        `${entry.component} ${entry.ref} has no name`,
      ).toBeTruthy();
    }

    const homeLabels = homeComponents.map((entry) => entry.label);
    for (const label of [
      "Popup sections",
      "Remind me on X",
      "Your library",
      "Sync now",
    ]) {
      expect(homeLabels, `${label} is missing from Home snapshot`).toContain(
        label,
      );
    }

    const remindResult = await agent.act({
      steps: [{ ref: "Remind me on X", action: "setChecked", args: [false] }],
    });
    expect(remindResult.ok, remindResult.error?.message).toBe(true);
    expect(onSaveSettings).toHaveBeenCalledWith({ remindersEnabled: false });

    await user.click(screen.getByRole("tab", { name: "Settings" }));

    const settingsComponents = agent
      .snapshot()
      .filter(
        (entry) =>
          !entry.offPage &&
          entry.component !== "more" &&
          entry.component !== "closed",
      );
    for (const entry of settingsComponents) {
      expect(
        entry.label,
        `${entry.component} ${entry.ref} has no name`,
      ).toBeTruthy();
    }

    const settingsLabels = settingsComponents.map((entry) => entry.label);
    for (const label of [
      "X bookmarks by email",
      "Email address",
      "Turn on",
      "How EchoMark works",
      "Clear library",
    ]) {
      expect(
        settingsLabels,
        `${label} is missing from Settings snapshot`,
      ).toContain(label);
    }

    const emailResult = await agent.act({
      steps: [
        { ref: "X bookmarks by email", action: "setChecked", args: [false] },
      ],
    });
    expect(emailResult.ok, emailResult.error?.message).toBe(true);
    expect(onSaveSettings).toHaveBeenCalledWith({
      emailEnabled: false,
      emailStatus: "idle",
    });
  });
});
