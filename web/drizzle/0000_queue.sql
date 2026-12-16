CREATE TABLE submissions (
 id TEXT PRIMARY KEY,
 receipt TEXT NOT NULL UNIQUE,
 created INTEGER NOT NULL,
 payload TEXT NOT NULL,
 card TEXT,
 state TEXT NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','review','published','declined','withdrawn','accepted')),
 issue INTEGER UNIQUE,
 revision INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX queue ON submissions(state,created);
--> statement-breakpoint
CREATE TABLE limits (slot TEXT PRIMARY KEY, until_time INTEGER NOT NULL, hits INTEGER NOT NULL);
