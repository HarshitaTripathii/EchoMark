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
          onOpenTopic={vi.fn()}
        />
      );
    }

    render(<Harness />);

    await user.click(screen.getByRole("button", { name: "Settings" }));

    const components = agent
      .snapshot()
      .filter((entry) => !entry.offPage && entry.component !== "more");

    for (const entry of components) {
      expect(
        entry.label,
        `${entry.component} ${entry.ref} has no name`,
      ).toBeTruthy();
    }

    const labels = components.map((entry) => entry.label);
    for (const label of [
      "Sync now",
      "EchoMark settings",
      "Reminders while scrolling",
      "Keep pin on screen",
      "Reminder frequency",
      "Reading pause",
      "Clear library",
      "Open Kubernetes, 7 saved posts",
      "Open @awscloud, 4 saved posts",
    ]) {
      expect(labels, `${label} is missing from the snapshot`).toContain(label);
    }

    const result = await agent.act({
      steps: [
        { ref: "Reminders while scrolling", action: "setChecked", args: [false] },
        { ref: "Reminder frequency", action: "setValue", args: ["rare"] },
      ],
    });
    expect(result.ok, result.error?.message).toBe(true);
    expect(onSaveSettings).toHaveBeenCalledWith({ remindersEnabled: false });
    expect(onSaveSettings).toHaveBeenCalledWith({
      reminderFrequency: "rare",
    });
  });
});
