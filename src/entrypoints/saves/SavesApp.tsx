"use client";

import { useMemo, useState } from "react";
import { Button } from "@ui-sdk/react/button";
import { Input, InputClear, InputGroup } from "@ui-sdk/react/input";
import {
  ArrowUpRightIcon,
  CloseIcon,
  EchoMark,
  SearchIcon,
} from "@/components/icons";
import { savedOn } from "@/lib/format";
import type { SaveRecord } from "@/lib/types";

export type SavesAppProps = {
  topic: string;
  kind: string;
  tweets: SaveRecord[] | null;
  onClose: () => void;
};

export function SavesApp({ topic, kind, tweets, onClose }: SavesAppProps) {
  const [query, setQuery] = useState("");
  const isAuthor = kind === "author";

  const filtered = useMemo(() => {
    if (!tweets) return [];
    const needle = query.trim().toLowerCase();
    if (!needle) return tweets;
    return tweets.filter((tweet) => {
      return (
        tweet.text.toLowerCase().includes(needle) ||
        tweet.authorName.toLowerCase().includes(needle) ||
        tweet.authorHandle.toLowerCase().includes(needle)
      );
    });
  }, [tweets, query]);

  return (
    <div className="saves-page">
      <header className="saves-head">
        <div className="brand">
          <span className="mark">
            <EchoMark />
          </span>
          EchoMark
        </div>
        <Button
          className="saves-close"
          aria-label="Close this page"
          onClick={onClose}
        >
          <CloseIcon />
        </Button>
      </header>

      <main className="saves-main">
        <div className="saves-title">
          <h1>
            Saved posts {isAuthor ? "from " : "about "}
            <span>{isAuthor ? `@${topic}` : topic}</span>
          </h1>
          <p>
            {tweets === null
              ? "Reading your library…"
              : `${filtered.length} ${
                  filtered.length === 1 ? "post" : "posts"
                } · newest saves first`}
          </p>
        </div>

        <div className="search-row">
          <InputGroup>
            <SearchIcon aria-hidden="true" />
            <Input
              type="search"
              aria-label="Search saved posts"
              placeholder="Search these saved posts"
              value={query}
              onValueChange={setQuery}
            />
            <InputClear aria-label="Clear search" />
          </InputGroup>
        </div>

        {tweets === null ? null : filtered.length === 0 ? (
          <div className="saves-empty">
            {tweets.length === 0 ? (
              <>
                <strong>This topic changed while you were away.</strong>
                Open the EchoMark popup to see your current topics.
              </>
            ) : (
              <>
                <strong>No saved posts match “{query}”.</strong>
                Try a shorter word.
              </>
            )}
          </div>
        ) : (
          <div className="saves-list">
            {filtered.map((tweet) => (
              <a
                className="save-card"
                href={tweet.url}
                target="_blank"
                rel="noopener noreferrer"
                key={tweet.id}
              >
                <div className="save-author">
                  <strong>{tweet.authorName}</strong>
                  <span>@{tweet.authorHandle}</span>
                </div>
                <p className="save-text">{tweet.text}</p>
                <div className="save-foot">
                  <span>{savedOn(tweet.savedAt)}</span>
                  <span className="save-open">
                    Open on X
                    <ArrowUpRightIcon aria-hidden="true" />
                  </span>
                </div>
              </a>
            ))}
          </div>
        )}
      </main>

      <footer className="saves-foot">
        Stored locally in your browser by EchoMark. Nothing ever leaves your
        machine.
      </footer>
    </div>
  );
}
