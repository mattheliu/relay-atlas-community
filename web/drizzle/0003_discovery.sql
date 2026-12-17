ALTER TABLE submissions ADD COLUMN origin_key TEXT;
--> statement-breakpoint
ALTER TABLE submissions ADD COLUMN origin_url TEXT;
--> statement-breakpoint
ALTER TABLE submissions ADD COLUMN origin_hash TEXT;
--> statement-breakpoint
ALTER TABLE submissions ADD COLUMN observed_hash TEXT;
--> statement-breakpoint
ALTER TABLE submissions ADD COLUMN origin_stamp INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE submissions ADD COLUMN index_rights TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX discovery_key ON submissions(origin_key);
--> statement-breakpoint
CREATE UNIQUE INDEX discovery_url ON submissions(origin_url);
