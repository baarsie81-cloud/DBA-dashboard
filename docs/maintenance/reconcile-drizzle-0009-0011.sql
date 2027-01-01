-- Manual maintenance candidate. Use a reviewed target and recovery point,
-- with other migration runners stopped. Keep this file outside drizzle/.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '15s';
SET LOCAL search_path = pg_catalog;
LOCK TABLE public.mortgage_cases, public.dashboard_users IN ACCESS SHARE MODE;
LOCK TABLE drizzle.__drizzle_migrations IN SHARE ROW EXCLUSIVE MODE;

DO $reconcile$
DECLARE
  expected jsonb;
  actual jsonb;
  column_definitions text[];
  constraint_definitions text[];
  index_definitions text[];
  insert_columns text[];
  update_columns text[];
BEGIN
  SELECT array_agg(format('%s:%s:%s:%s', a.attname,
      format_type(a.atttypid, a.atttypmod), a.attnotnull, pg_get_expr(d.adbin, d.adrelid))
      ORDER BY a.attname)
    INTO column_definitions
    FROM pg_attribute a
    LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
    WHERE a.attnum > 0 AND NOT a.attisdropped
      AND (a.attrelid = 'public.dashboard_users'::regclass
        OR (a.attrelid = 'public.mortgage_cases'::regclass AND a.attname = 'has_passed'));

  SELECT array_agg(conname || ':' || pg_get_constraintdef(oid) ORDER BY conname)
    INTO constraint_definitions
    FROM pg_constraint
    WHERE conrelid = 'public.dashboard_users'::regclass AND contype <> 'n';

  SELECT array_agg(pg_get_indexdef(indexrelid) ORDER BY pg_get_indexdef(indexrelid))
    INTO index_definitions
    FROM pg_index
    WHERE indrelid = 'public.dashboard_users'::regclass;

  SELECT array_agg(attname::text ORDER BY attname) FILTER (
           WHERE has_column_privilege('dba_dashboard_runtime', attrelid, attnum, 'INSERT')),
         array_agg(attname::text ORDER BY attname) FILTER (
           WHERE has_column_privilege('dba_dashboard_runtime', attrelid, attnum, 'UPDATE'))
    INTO insert_columns, update_columns
    FROM pg_attribute
    WHERE attrelid = 'public.dashboard_users'::regclass AND attnum > 0 AND NOT attisdropped;

  IF column_definitions IS DISTINCT FROM ARRAY[
      'active:boolean:t:true', 'archived_at:timestamp with time zone:f:',
      'auth_user_id:text:f:', 'email:text:t:', 'has_passed:boolean:t:false',
      'id:uuid:t:gen_random_uuid()', 'name:text:t:', 'role:text:t:''medewerker''::text']
    OR constraint_definitions IS DISTINCT FROM ARRAY[
      'dashboard_users_archived_employee_check:CHECK (((archived_at IS NULL) OR ((role = ''medewerker''::text) AND (NOT active))))',
      'dashboard_users_auth_user_id_key:UNIQUE (auth_user_id)',
      'dashboard_users_email_check:CHECK ((((length(email) >= 3) AND (length(email) <= 254)) AND (email = lower(btrim(email)))))',
      'dashboard_users_email_key:UNIQUE (email)',
      'dashboard_users_name_check:CHECK (((length(btrim(name)) >= 1) AND (length(btrim(name)) <= 120)))',
      'dashboard_users_pkey:PRIMARY KEY (id)',
      'dashboard_users_role_check:CHECK ((role = ANY (ARRAY[''manager''::text, ''medewerker''::text])))']
    OR index_definitions IS DISTINCT FROM ARRAY[
      'CREATE UNIQUE INDEX dashboard_users_auth_user_id_key ON public.dashboard_users USING btree (auth_user_id)',
      'CREATE UNIQUE INDEX dashboard_users_email_key ON public.dashboard_users USING btree (email)',
      'CREATE UNIQUE INDEX dashboard_users_pkey ON public.dashboard_users USING btree (id)']
    OR EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.dashboard_users'::regclass AND NOT convalidated)
    OR EXISTS (SELECT 1 FROM pg_index WHERE indrelid = 'public.dashboard_users'::regclass AND (NOT indisvalid OR NOT indisready))
    OR insert_columns IS DISTINCT FROM ARRAY['email', 'name']
    OR update_columns IS DISTINCT FROM ARRAY['active', 'archived_at', 'auth_user_id']
    OR NOT has_table_privilege('dba_dashboard_runtime', 'public.dashboard_users', 'SELECT')
    OR has_table_privilege('dba_dashboard_runtime', 'public.dashboard_users', 'DELETE, TRUNCATE, TRIGGER, REFERENCES')
    OR EXISTS (SELECT 1 FROM pg_class WHERE oid = 'public.dashboard_users'::regclass AND (relrowsecurity OR relforcerowsecurity))
    OR EXISTS (SELECT 1 FROM pg_policy WHERE polrelid IN ('public.dashboard_users'::regclass, 'drizzle.__drizzle_migrations'::regclass))
    OR EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid IN (
        'public.dashboard_users'::regclass, 'drizzle.__drizzle_migrations'::regclass) AND NOT tgisinternal)
    OR EXISTS (SELECT 1 FROM pg_rewrite WHERE ev_class = 'drizzle.__drizzle_migrations'::regclass)
  THEN
    RAISE EXCEPTION 'Schema or runtime privileges differ from the reviewed 0009–0011 effects';
  END IF;

  SELECT jsonb_agg(jsonb_build_array(hash, created_at) ORDER BY created_at)
    INTO expected FROM (VALUES
      ('2f179d1a3ae1d58e38edeec5e7bc6681d708e84d28a488c6a26b4d84cd5a0eda', 1789241703589::bigint),
      ('a3afe70eeb7b10cc4c1577cebf10beaa3d2d288d3a315edf7ee179aec228381c', 1789308210870::bigint),
      ('d3ff60ada20995beaf4a6fb1e32e70c0c7eabc2c11feb00835966f0d45d7b099', 1789315000000::bigint),
      ('fe71a9a7057daecd7b06ccadc5c3361d71e64bd24a7c2c90dce2cd9cdb07c497', 1789319000000::bigint),
      ('471fbbc11db835c025dfff4f28642e30f560be3126ec65b1abf716a2ca6c7d19', 1789322000000::bigint),
      ('b32dbe244c7f80879f66c6a332fabbdb14435a9f53a7542543019da057326e5f', 1789500000000::bigint),
      ('5598bd7183aabd2e88b33b09755767f52b3780f0c996cf84039b70c15a5ec426', 1789510000000::bigint),
      ('266eb201b582be3c20010a9c1ead819e865bc13df79f63f08699a67503c03b52', 1789515000000::bigint),
      ('c146430a2460995cd5fe13e86fdf4a46abbd903f0123f1cef0d50c39f1a97f32', 1792000000000::bigint),
      ('444d337741a070b5f04bd0f941d43d2807e6ab1b67cdbced9864f33aa684a8d9', 1793200000000::bigint),
      ('e749be16650dc0913261c43053147fde989631336c11a146845678b03bbd59c7', 1798117200000::bigint),
      ('5969861f23dd2fe78890563d169f139ca0d1f546017b094c2094b3efef903b32', 1798225200000::bigint)
    ) AS source(hash, created_at);
  SELECT jsonb_agg(jsonb_build_array(hash, created_at) ORDER BY created_at, id)
    INTO actual FROM drizzle.__drizzle_migrations;

  IF actual = expected THEN
    RAISE NOTICE 'Journal already matches 0000–0011';
    RETURN;
  END IF;

  IF actual IS DISTINCT FROM (SELECT jsonb_agg(value ORDER BY position)
      FROM jsonb_array_elements(expected) WITH ORDINALITY AS entry(value, position)
      WHERE position <= 9) THEN
    RAISE EXCEPTION 'Unexpected journal state: expected exactly 0000–0008 or 0000–0011';
  END IF;

  INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
    SELECT value->>0, (value->>1)::bigint
    FROM jsonb_array_elements(expected) WITH ORDINALITY AS entry(value, position)
    WHERE position > 9 ORDER BY position;

  SELECT jsonb_agg(jsonb_build_array(hash, created_at) ORDER BY created_at, id)
    INTO actual FROM drizzle.__drizzle_migrations;
  IF actual IS DISTINCT FROM expected THEN
    RAISE EXCEPTION 'Journal verification failed';
  END IF;
END
$reconcile$;

COMMIT;
