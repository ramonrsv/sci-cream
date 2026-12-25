-- Manual rollback for 0007_add_notifications. Deliberately outside meta/_journal.json: drizzle has
-- no notion of a down migration, and a file it tracked would be applied as a forward step.
--
-- The migration is expand-only, so the app build that predates it runs fine against the migrated
-- schema and this is never needed to unblock a rollback — only to reclaim the tables.
--
--   psql "$POSTGRES_URL" -v ON_ERROR_STOP=1 -f drizzle/rollback/0007_add_notifications.down.sql
--   psql "$POSTGRES_URL" -c "DELETE FROM drizzle.__drizzle_migrations WHERE id = <the 0007 row>"
--
-- Every comment notification, announcement and read marker is lost.

DROP TABLE "announcement_reads";
DROP TABLE "announcements";
DROP TABLE "comment_notifications";
DROP TYPE "public"."announcement_audience";
DROP TYPE "public"."comment_notification_kind";
