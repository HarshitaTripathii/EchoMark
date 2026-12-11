CREATE TABLE IF NOT EXISTS subscribers (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  manage_token TEXT NOT NULL UNIQUE,
  confirm_token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  confirmed_at INTEGER,
  paused_until INTEGER,
  last_sent_at INTEGER,
  last_topic TEXT
);

CREATE TABLE IF NOT EXISTS pending_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subscriber_id TEXT NOT NULL,
  topic TEXT NOT NULL,
  author TEXT NOT NULL,
  text TEXT NOT NULL,
  url TEXT NOT NULL,
  saved_at INTEGER NOT NULL,
  UNIQUE(subscriber_id, url)
);

CREATE INDEX IF NOT EXISTS pending_posts_subscriber
  ON pending_posts (subscriber_id);

CREATE INDEX IF NOT EXISTS pending_posts_topic
  ON pending_posts (subscriber_id, topic);
