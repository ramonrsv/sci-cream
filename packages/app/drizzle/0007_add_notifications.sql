CREATE TYPE "public"."announcement_audience" AS ENUM('Everyone', 'Admins');--> statement-breakpoint
CREATE TYPE "public"."comment_notification_kind" AS ENUM('Reply', 'Thread', 'Comment', 'Report');--> statement-breakpoint
CREATE TABLE "announcement_reads" (
	"announcement_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"read_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "announcement_reads_announcement_id_user_id_pk" PRIMARY KEY("announcement_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "announcements" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "announcements_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"audience" "announcement_audience" DEFAULT 'Everyone' NOT NULL,
	"title" text NOT NULL,
	"body" text,
	"href" text,
	"source_key" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "announcements_source_key_unique" UNIQUE("source_key"),
	CONSTRAINT "announcements_title_len" CHECK (char_length("announcements"."title") BETWEEN 1 AND 120),
	CONSTRAINT "announcements_body_len" CHECK (char_length("announcements"."body") <= 1000),
	CONSTRAINT "announcements_href_in_app" CHECK ("announcements"."href" ~ '^/(?![/\\])')
);
--> statement-breakpoint
CREATE TABLE "comment_notifications" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "comment_notifications_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"recipient" integer NOT NULL,
	"kind" "comment_notification_kind" NOT NULL,
	"comment_id" integer NOT NULL,
	"actor" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"read_at" timestamp,
	CONSTRAINT "comment_notifications_recipient_kind_comment_key" UNIQUE("recipient","kind","comment_id")
);
--> statement-breakpoint
ALTER TABLE "announcement_reads" ADD CONSTRAINT "announcement_reads_announcement_id_announcements_id_fk" FOREIGN KEY ("announcement_id") REFERENCES "public"."announcements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcement_reads" ADD CONSTRAINT "announcement_reads_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comment_notifications" ADD CONSTRAINT "comment_notifications_recipient_users_id_fk" FOREIGN KEY ("recipient") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comment_notifications" ADD CONSTRAINT "comment_notifications_comment_id_comments_id_fk" FOREIGN KEY ("comment_id") REFERENCES "public"."comments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comment_notifications" ADD CONSTRAINT "comment_notifications_actor_users_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "announcements_created_idx" ON "announcements" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "comment_notifications_recipient_idx" ON "comment_notifications" USING btree ("recipient","created_at");--> statement-breakpoint
CREATE INDEX "comment_notifications_unread_idx" ON "comment_notifications" USING btree ("recipient") WHERE "comment_notifications"."read_at" IS NULL;--> statement-breakpoint
CREATE INDEX "comment_notifications_comment_idx" ON "comment_notifications" USING btree ("comment_id");