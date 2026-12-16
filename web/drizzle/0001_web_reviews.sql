ALTER TABLE submissions ADD COLUMN peer INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE submissions ADD COLUMN proposer TEXT;
--> statement-breakpoint
CREATE TABLE ballots (
 target TEXT NOT NULL,
 voter TEXT NOT NULL,
 choice TEXT NOT NULL CHECK (choice IN ('yes','no')),
 familiar INTEGER NOT NULL,
 reason TEXT NOT NULL,
 changed INTEGER NOT NULL,
 nonce TEXT NOT NULL,
 PRIMARY KEY (target,voter)
);
--> statement-breakpoint
CREATE INDEX ballot_time ON ballots(target,changed);
--> statement-breakpoint
CREATE INDEX open_reviews ON submissions(peer,state,created);
