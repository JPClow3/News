CREATE TABLE "feed_cache" (
	"feed_url" text PRIMARY KEY NOT NULL,
	"etag" text,
	"last_modified" text,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_status" smallint,
	"last_error" text
);
--> statement-breakpoint
ALTER TABLE "articles" ADD COLUMN "excerpt" text;