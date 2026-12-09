ALTER TABLE "guests" DROP CONSTRAINT "guests_has_contact";--> statement-breakpoint
ALTER TABLE "guests" ADD COLUMN "is_balas_kondangan" boolean DEFAULT false NOT NULL;