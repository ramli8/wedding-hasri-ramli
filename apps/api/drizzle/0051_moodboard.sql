CREATE TABLE "moodboard_colors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sort_order" integer NOT NULL,
	"name" text NOT NULL,
	"hex" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "moodboard_colors_hex_valid" CHECK ("moodboard_colors"."hex" ~ '^#[0-9A-F]{6}$')
);
--> statement-breakpoint
CREATE TABLE "moodboard_config" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"token" text NOT NULL,
	"concept" text,
	"cover_media_id" uuid,
	CONSTRAINT "moodboard_config_singleton" CHECK ("moodboard_config"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "moodboard_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"section_id" uuid NOT NULL,
	"sort_order" integer NOT NULL,
	"caption" text,
	"media_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "moodboard_photos_mediaId_unique" UNIQUE("media_id")
);
--> statement-breakpoint
CREATE TABLE "moodboard_sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"sort_order" integer NOT NULL,
	"title" text NOT NULL,
	"time" text,
	"match" text DEFAULT 'vibe' NOT NULL,
	"notes" text,
	"song_title" text,
	"song_artist" text,
	"song_part" text,
	"sources" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "moodboard_sections_kind_valid" CHECK ("moodboard_sections"."kind" in ('gaya', 'momen')),
	CONSTRAINT "moodboard_sections_match_valid" CHECK ("moodboard_sections"."match" in ('vibe', 'mirip')),
	CONSTRAINT "moodboard_sections_time_valid" CHECK ("moodboard_sections"."time" is null or "moodboard_sections"."time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
);
--> statement-breakpoint
ALTER TABLE "moodboard_config" ADD CONSTRAINT "moodboard_config_cover_media_id_media_id_fk" FOREIGN KEY ("cover_media_id") REFERENCES "public"."media"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moodboard_photos" ADD CONSTRAINT "moodboard_photos_section_id_moodboard_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."moodboard_sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moodboard_photos" ADD CONSTRAINT "moodboard_photos_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "moodboard_photos_section_idx" ON "moodboard_photos" USING btree ("section_id","sort_order");