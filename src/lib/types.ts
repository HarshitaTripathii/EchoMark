export type SavedTweet = {
  id: string;
  text: string;
  authorHandle: string;
  authorName: string;
  createdAt: string;
  url: string;
};

export type SaveRecord = SavedTweet & {
  savedAt: number;
  embedding?: number[];
};

export type Topic = {
  keyword: string;
  kind: "meaning" | "author";
  count: number;
  tweetIds: string[];
  keywords: string[];
};

export type MatchAnchor = {
  id: string;
  text: string;
  authorHandle: string;
  authorName: string;
};

export type Match = {
  keyword: string;
  kind: "meaning" | "author";
  strength: number;
  count: number;
  road: "meaning" | "family" | "literal";
  anchor?: MatchAnchor;
};

export type Road = Match["road"] | "none";

export type Concept = { name: string; embedding: number[] };

export type InboxItem = {
  key: string;
  keyword: string;
  kind: "meaning" | "author";
  count: number;
  firstMatchedAt: number;
  lastMatchedAt: number;
  anchor?: MatchAnchor;
};

export type LibraryOverview = {
  count: number;
  topicCount: number;
  lastSyncAt: number | null;
  topics: Topic[];
  sync: { running: boolean; count: number };
  version: string;
};

export type SyncStatus = { running: boolean; count: number };
