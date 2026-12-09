ALTER TABLE "guestbook" ADD COLUMN "parent_id" uuid;--> statement-breakpoint
ALTER TABLE "guestbook" ADD CONSTRAINT "guestbook_parent_id_guestbook_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."guestbook"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "guestbook_parent_idx" ON "guestbook" USING btree ("parent_id");