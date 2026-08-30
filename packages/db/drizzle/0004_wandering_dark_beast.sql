CREATE TYPE "public"."intelligence_run_status" AS ENUM('running', 'ok', 'partial', 'failed');--> statement-breakpoint
CREATE TYPE "public"."intelligence_stage" AS ENUM('cluster', 'analyze', 'brief');--> statement-breakpoint
CREATE TABLE "intelligence_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"topic_id" uuid NOT NULL,
	"stage" "intelligence_stage" NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"status" "intelligence_run_status" DEFAULT 'running' NOT NULL,
	"model_id" text,
	"metrics" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"errors" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "intelligence_runs" ADD CONSTRAINT "intelligence_runs_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "intelligence_runs_topic_stage_started_idx" ON "intelligence_runs" USING btree ("topic_id","stage","started_at");