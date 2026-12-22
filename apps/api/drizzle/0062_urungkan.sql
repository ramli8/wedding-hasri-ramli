CREATE TABLE "undo_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"snapshot" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "undo_media" (
	"entry_id" uuid NOT NULL,
	"media_id" uuid NOT NULL,
	CONSTRAINT "undo_media_entry_id_media_id_pk" PRIMARY KEY("entry_id","media_id")
);
--> statement-breakpoint
ALTER TABLE "undo_media" ADD CONSTRAINT "undo_media_entry_id_undo_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."undo_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "undo_media" ADD CONSTRAINT "undo_media_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "undo_entries_created_idx" ON "undo_entries" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "undo_media_media_idx" ON "undo_media" USING btree ("media_id");