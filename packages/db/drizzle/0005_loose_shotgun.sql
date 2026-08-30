CREATE TYPE "public"."intelligence_attempt_status" AS ENUM('succeeded', 'retrying', 'failed');--> statement-breakpoint
CREATE TABLE "intelligence_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"stage" "intelligence_stage" NOT NULL,
	"article_id" uuid,
	"provider" text NOT NULL,
	"attempt" integer NOT NULL,
	"status" "intelligence_attempt_status" NOT NULL,
	"http_status" smallint,
	"error_message" text,
	"backoff_ms" integer DEFAULT 0 NOT NULL,
	"duration_ms" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "intelligence_attempts" ADD CONSTRAINT "intelligence_attempts_run_id_intelligence_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."intelligence_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intelligence_attempts" ADD CONSTRAINT "intelligence_attempts_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "intelligence_attempts_run_created_idx" ON "intelligence_attempts" USING btree ("run_id","created_at");--> statement-breakpoint
CREATE INDEX "intelligence_attempts_article_created_idx" ON "intelligence_attempts" USING btree ("article_id","created_at");