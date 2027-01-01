import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { readMigrationFiles } from "drizzle-orm/migrator";
import postgres from "postgres";

const socket = process.env.DBA_TEST_PG_SOCKET;
if (!socket?.startsWith("/private/tmp/")) {
  throw new Error("Provide the Unix socket directory for a disposable PostgreSQL cluster.");
}

const database = postgres({
  host: socket,
  database: "dba_test_journal",
  username: "postgres",
  port: 55493,
  max: 1,
  onnotice: () => undefined,
  prepare: false,
});
const source = { migrationsFolder: "drizzle" };
const migrations = readMigrationFiles(source);
const correctionFile = "docs/maintenance/reconcile-drizzle-0009-0011.sql";
const businessTables = [
  "advisors", "dashboard_settings", "dashboard_users", "excel_imports",
  "lender_aliases", "lenders", "mortgage_case_advisors", "mortgage_cases",
];

const readJournal = async () => Array.from(await database.unsafe(
  "select id, hash, created_at::text from drizzle.__drizzle_migrations order by created_at",
));
const expectedJournal = migrations.map(({ hash, folderMillis }) => ({
  hash,
  created_at: String(folderMillis),
}));

async function businessState() {
  return Promise.all(businessTables.map(async (table) => {
    const [row] = await database.unsafe(
      `select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)), '[]') as rows from public.${table} t`,
    );
    return row.rows;
  }));
}

test("reconcile existing effects once, reject drift and leave all app data intact", async () => {
  const carrier = await mkdtemp(join(tmpdir(), "dba-journal-"));
  const correction = await readFile(correctionFile, "utf8");
  try {
    const [target] = await database`select inet_server_addr() as ip, current_database() as name`;
    assert.equal(target.ip, null);
    assert.equal(target.name, "dba_test_journal");
    await database`create role dba_dashboard_runtime nologin`;
    await migrate(drizzle(database), source);
    assert.deepEqual((await readJournal()).map(({ hash, created_at }) => ({ hash, created_at })), expectedJournal);

    await database`insert into public.mortgage_cases(customer_name, has_passed) values ('Fictief dossier', true)`;
    await database`insert into public.dashboard_users(name, email, role, active, auth_user_id, archived_at)
      values ('Fictieve manager', 'manager@example.test', 'manager', true, 'mock-manager', null),
             ('Fictieve medewerker', 'staff@example.test', 'medewerker', true, 'mock-staff', null),
             ('Fictief archief', 'archive@example.test', 'medewerker', false, 'mock-archive', now())`;
    const before = await businessState();

    await database`delete from drizzle.__drizzle_migrations where created_at >= ${migrations[9].folderMillis}`;
    const original = await readJournal();

    await database`alter table public.mortgage_cases alter column has_passed set default true`;
    await assert.rejects(database.unsafe(correction), /Schema or runtime privileges differ/);
    await database`rollback`;
    assert.deepEqual(await readJournal(), original);
    await database`alter table public.mortgage_cases alter column has_passed set default false`;

    await database`update drizzle.__drizzle_migrations set hash = 'fixture-drift' where id = 1`;
    const drift = await readJournal();
    await assert.rejects(database.unsafe(correction), /Unexpected journal state/);
    await database`rollback`;
    assert.deepEqual(await readJournal(), drift);
    await database`update drizzle.__drizzle_migrations set hash = ${migrations[0].hash} where id = 1`;

    const secondConnection = postgres({
      host: socket, database: "dba_test_journal", username: "postgres", port: 55493,
      max: 1, onnotice: () => undefined, prepare: false,
    });
    try {
      await Promise.all([database.unsafe(correction), secondConnection.unsafe(correction)]);
    } finally {
      await secondConnection.end();
    }
    const reconciled = await readJournal();
    assert.deepEqual(reconciled.slice(0, 9), original);
    assert.deepEqual(reconciled.map(({ hash, created_at }) => ({ hash, created_at })), expectedJournal);
    await database.unsafe(correction);
    await migrate(drizzle(database), source);
    assert.deepEqual(await readJournal(), reconciled);
    assert.deepEqual(await businessState(), before);

    await database`set role dba_dashboard_runtime`;
    const visible = await database`select role, active, auth_user_id from public.dashboard_users order by role, active`;
    assert.equal(visible.length, 3);
    await assert.rejects(database`update public.dashboard_users set role = 'manager' where email = 'staff@example.test'`, /permission denied/);
    await database`reset role`;

    await cp("drizzle", carrier, { recursive: true });
    const journalFile = join(carrier, "meta", "_journal.json");
    const journal = JSON.parse(await readFile(journalFile, "utf8"));
    journal.entries.push({ idx: 12, version: "7", when: migrations[11].folderMillis + 1,
      tag: "0012_fixture", breakpoints: true });
    await writeFile(journalFile, JSON.stringify(journal));
    await writeFile(join(carrier, "0012_fixture.sql"), "create table public.fixture_next_migration(id integer primary key);");
    await migrate(drizzle(database), { migrationsFolder: carrier });
    await migrate(drizzle(database), { migrationsFolder: carrier });
    assert.equal((await readJournal()).length, 13);
    assert.deepEqual(await businessState(), before);
  } finally {
    await database.end();
    await rm(carrier, { recursive: true, force: true });
  }
});
