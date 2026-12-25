ALTER TABLE "public"."dashboard_users" ADD COLUMN "archived_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "public"."dashboard_users" ADD CONSTRAINT "dashboard_users_archived_employee_check"
  CHECK ("archived_at" IS NULL OR ("role" = 'medewerker' AND NOT "active"));
--> statement-breakpoint
GRANT UPDATE ("archived_at") ON "public"."dashboard_users" TO "dba_dashboard_runtime";
