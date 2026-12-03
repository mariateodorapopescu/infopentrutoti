CREATE TABLE "article_feedback" (
	"slug" varchar(80) NOT NULL,
	"visitor_hash" varchar(64) NOT NULL,
	"helpful" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "article_feedback_slug_visitor_hash_pk" PRIMARY KEY("slug","visitor_hash")
);
--> statement-breakpoint
CREATE TABLE "article_stats" (
	"slug" varchar(80) PRIMARY KEY NOT NULL,
	"views" bigint DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "views_non_negative" CHECK ("article_stats"."views" >= 0)
);
--> statement-breakpoint
CREATE TABLE "contact_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL,
	"email" varchar(254) NOT NULL,
	"message" text NOT NULL,
	"visitor_hash" varchar(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "message_length" CHECK (char_length("contact_messages"."message") between 10 and 5000)
);
--> statement-breakpoint
CREATE TABLE "poll_votes" (
	"poll_id" varchar(80) NOT NULL,
	"visitor_hash" varchar(64) NOT NULL,
	"option" varchar(80) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "poll_votes_poll_id_visitor_hash_pk" PRIMARY KEY("poll_id","visitor_hash")
);
--> statement-breakpoint
CREATE INDEX "article_stats_views_idx" ON "article_stats" USING btree ("views" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "contact_messages_created_idx" ON "contact_messages" USING btree ("created_at" DESC NULLS LAST);