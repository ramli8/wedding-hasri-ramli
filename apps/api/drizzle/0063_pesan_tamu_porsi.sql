CREATE TABLE "event_messages" (
	"event_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"body" text NOT NULL,
	CONSTRAINT "event_messages_event_id_kind_pk" PRIMARY KEY("event_id","kind"),
	CONSTRAINT "event_messages_kind_valid" CHECK ("event_messages"."kind" in ('tanggal', 'jelang'))
);
--> statement-breakpoint
CREATE TABLE "guest_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"guest_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"via" text NOT NULL,
	"admin_id" uuid,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guest_messages_kind_valid" CHECK ("guest_messages"."kind" in ('tanggal', 'undangan', 'pengingat', 'jelang')),
	CONSTRAINT "guest_messages_via_valid" CHECK ("guest_messages"."via" in ('whatsapp', 'instagram', 'other'))
);
--> statement-breakpoint
CREATE TABLE "portion_config" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"people_per_guest" double precision NOT NULL,
	"unanswered_percent" integer NOT NULL,
	"extra_people" integer NOT NULL,
	CONSTRAINT "portion_config_singleton" CHECK ("portion_config"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE "event_messages" ADD CONSTRAINT "event_messages_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guest_messages" ADD CONSTRAINT "guest_messages_guest_id_guests_id_fk" FOREIGN KEY ("guest_id") REFERENCES "public"."guests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guest_messages" ADD CONSTRAINT "guest_messages_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guest_messages" ADD CONSTRAINT "guest_messages_admin_id_admins_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "guest_messages_guest_idx" ON "guest_messages" USING btree ("guest_id","event_id","kind");--> statement-breakpoint
CREATE INDEX "guest_messages_admin_idx" ON "guest_messages" USING btree ("admin_id","sent_at");