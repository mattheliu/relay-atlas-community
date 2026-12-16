ALTER TABLE submissions ADD COLUMN cycle INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
ALTER TABLE submissions ADD COLUMN topic TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE submissions ADD COLUMN maker TEXT;
--> statement-breakpoint
ALTER TABLE submissions ADD COLUMN watching TEXT;
--> statement-breakpoint
ALTER TABLE submissions ADD COLUMN request TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE submissions ADD COLUMN manager_note TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE submissions ADD COLUMN command_id INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE ballots ADD COLUMN member TEXT;
--> statement-breakpoint
ALTER TABLE ballots ADD COLUMN public_nick TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE ballots ADD COLUMN advice TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TABLE volunteers (
 member TEXT PRIMARY KEY, topics TEXT NOT NULL, joined INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE assignments (
 target TEXT NOT NULL, member TEXT NOT NULL, cycle INTEGER NOT NULL,
 skipped INTEGER NOT NULL DEFAULT 0, assigned INTEGER NOT NULL,
 PRIMARY KEY(target,member)
);
--> statement-breakpoint
CREATE INDEX reviewers_open ON assignments(member, skipped);
--> statement-breakpoint
CREATE INDEX owner_notices ON submissions(watching, created);
--> statement-breakpoint
CREATE INDEX ballot_member ON ballots(member,target);
--> statement-breakpoint
CREATE INDEX ballot_credits ON ballots(public_nick, target);
--> statement-breakpoint
ALTER TABLE submissions ADD COLUMN revision_guard TEXT;
--> statement-breakpoint
ALTER TABLE ballots ADD COLUMN approved INTEGER NOT NULL DEFAULT 0;
