ALTER TABLE "invitation_cover" ADD COLUMN "closing_photo_media_id" uuid;--> statement-breakpoint
ALTER TABLE "invitation_cover" ADD COLUMN "story_ig_photo_media_id" uuid;--> statement-breakpoint
ALTER TABLE "invitation_cover" ADD COLUMN "texts" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "invitation_cover" ADD CONSTRAINT "invitation_cover_closing_photo_media_id_media_id_fk" FOREIGN KEY ("closing_photo_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation_cover" ADD CONSTRAINT "invitation_cover_story_ig_photo_media_id_media_id_fk" FOREIGN KEY ("story_ig_photo_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;