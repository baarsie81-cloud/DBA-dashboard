CREATE TABLE "public"."dashboard_users" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" text NOT NULL,
  "email" text NOT NULL UNIQUE,
  "role" text NOT NULL DEFAULT 'medewerker',
  "active" boolean NOT NULL DEFAULT true,
  "auth_user_id" text UNIQUE,
  CONSTRAINT "dashboard_users_name_check" CHECK (length(btrim("name")) BETWEEN 1 AND 120),
  CONSTRAINT "dashboard_users_email_check" CHECK (length("email") BETWEEN 3 AND 254 AND "email" = lower(btrim("email"))),
  CONSTRAINT "dashboard_users_role_check" CHECK ("role" IN ('manager', 'medewerker'))
);
--> statement-breakpoint
GRANT SELECT, INSERT ("name", "email"), UPDATE ("active", "auth_user_id")
ON "public"."dashboard_users" TO "dba_dashboard_runtime";
