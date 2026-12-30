CREATE SEQUENCE "public"."buwuh_rev_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
ALTER TABLE "buwuh_entries" DROP CONSTRAINT "buwuh_entries_satu_jenis";--> statement-breakpoint
ALTER TABLE "buwuh_entries" ADD COLUMN "gender" text;--> statement-breakpoint
ALTER TABLE "buwuh_entries" ADD COLUMN "amount_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "buwuh_entries" ADD COLUMN "envelope_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "buwuh_entries" ADD COLUMN "envelope_marks" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "buwuh_entries" ADD COLUMN "rev" bigint DEFAULT nextval('buwuh_rev_seq') NOT NULL;--> statement-breakpoint
-- Uang yang sudah dicatat di meja = amplop yang diterima saat itu. Id tandanya = id catatannya, sama
-- dengan yang dibuat HP meja saat catatan lamanya dinaikkan versinya.
UPDATE "buwuh_entries" SET "envelope_at" = "recorded_at", "envelope_marks" = jsonb_build_array(jsonb_build_object('id', "id", 'at', to_char("recorded_at" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'undone', false)) WHERE "amount" > 0;--> statement-breakpoint
CREATE INDEX "buwuh_entries_rev_idx" ON "buwuh_entries" USING btree ("rev");--> statement-breakpoint
ALTER TABLE "buwuh_entries" ADD CONSTRAINT "buwuh_entries_gender_valid" CHECK ("buwuh_entries"."gender" in ('perempuan', 'laki-laki'));--> statement-breakpoint
ALTER TABLE "buwuh_entries" ADD CONSTRAINT "buwuh_entries_ada_isi" CHECK ("buwuh_entries"."deleted_at" is not null or "buwuh_entries"."envelope_at" is not null or "buwuh_entries"."amount" > 0 or jsonb_array_length("buwuh_entries"."items") > 0);