-- Manual rollback for 0006_add_tracking_opt_out. Deliberately outside meta/_journal.json: drizzle
-- has no notion of a down migration, and a file it tracked would be applied as a forward step.
--
-- The migration is expand-only, so the app build that predates it runs fine against the migrated
-- schema and this is never needed to unblock a rollback — only to reclaim the column.
--
--   psql "$POSTGRES_URL" -v ON_ERROR_STOP=1 -f drizzle/rollback/0006_add_tracking_opt_out.down.sql
--   psql "$POSTGRES_URL" -c "DELETE FROM drizzle.__drizzle_migrations WHERE id = <the 0006 row>"
--
-- Every user's tracking opt-out is lost.

ALTER TABLE "users" DROP COLUMN "tracking_opt_out";
