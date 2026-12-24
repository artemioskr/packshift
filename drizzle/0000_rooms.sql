CREATE TABLE rooms (code TEXT PRIMARY KEY NOT NULL, version INTEGER NOT NULL, expires INTEGER NOT NULL, state TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX rooms_expiry ON rooms(expires);
