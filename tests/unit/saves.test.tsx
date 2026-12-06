import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { browser } from "wxt/browser";
import { SavesApp } from "@/entrypoints/saves/SavesApp";
import type { SaveRecord } from "@/lib/types";

function tweet(
  id: string,
  text: string,
  authorName: string,
  authorHandle: string,
): SaveRecord {
  return {
    id,
    text,
    authorName,
    authorHandle,
    createdAt: "",
    url: `https://x.com/${authorHandle}/status/${id}`,
    savedAt: 1_700_000_000_000,
  };
}

const tweets = [
  tweet("1", "Kubernetes autoscaling notes", "AWS Cloud", "awscloud"),
  tweet("2", "Lambda cold starts and memory", "AWS Developers", "awsdevs"),
  tweet("3", "Kubernetes deployment checklist", "SRE Weekly", "sreweekly"),
];

describe("SavesApp", () => {
  it("lists the saved posts for a topic", () => {
    render(
      <SavesApp topic="Kubernetes" kind="meaning" tweets={tweets} onClose={vi.fn()} />,
    );
    expect(
      screen.getByRole("heading", { name: /Saved posts about Kubernetes/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("3 posts · newest saves first")).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(3);
  });

  it("filters by text, author or handle, and clears the search", async () => {
    const user = userEvent.setup();
    render(
      <SavesApp topic="Kubernetes" kind="meaning" tweets={tweets} onClose={vi.fn()} />,
    );

    const search = screen.getByRole("searchbox", {
      name: "Search saved posts",
    });
    await user.type(search, "lambda");
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByText("1 post · newest saves first")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getAllByRole("link")).toHaveLength(3);
  });

  it("explains an empty result instead of going blank", async () => {
    const user = userEvent.setup();
    render(
      <SavesApp topic="Kubernetes" kind="meaning" tweets={tweets} onClose={vi.fn()} />,
    );
    const search = screen.getByRole("searchbox", {
      name: "Search saved posts",
    });
    await user.type(search, "zzzz");
    expect(screen.getByText(/No saved posts match/)).toBeInTheDocument();
  });

  it("explains when the topic regrouped while away", () => {
    render(
      <SavesApp topic="Kubernetes" kind="meaning" tweets={[]} onClose={vi.fn()} />,
    );
    expect(
      screen.getByText("This topic changed while you were away."),
    ).toBeInTheDocument();
  });

  it("closes the page from the close button", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <SavesApp topic="Kubernetes" kind="meaning" tweets={tweets} onClose={onClose} />,
    );
    await user.click(
      screen.getByRole("button", { name: "Close this page" }),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("names an author topic from the @handle", () => {
    render(
      <SavesApp topic="awscloud" kind="author" tweets={tweets} onClose={vi.fn()} />,
    );
    expect(
      screen.getByRole("heading", { name: /Saved posts from @awscloud/ }),
    ).toBeInTheDocument();
  });
});
