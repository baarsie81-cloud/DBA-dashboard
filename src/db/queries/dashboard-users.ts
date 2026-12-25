import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { dashboardUsers } from "@/db/schema";

type Identity = { email: string; userId: string };

export async function isAllowedEmail(email: string): Promise<boolean> {
  const [user] = await getDb().select({ id: dashboardUsers.id })
    .from(dashboardUsers).where(and(eq(dashboardUsers.email, email), eq(dashboardUsers.active, true)));
  return Boolean(user);
}

export async function findActiveUser(identity: Identity) {
  const [user] = await getDb().select({ id: dashboardUsers.id, role: dashboardUsers.role })
    .from(dashboardUsers).where(and(
      eq(dashboardUsers.email, identity.email),
      eq(dashboardUsers.authUserId, identity.userId),
      eq(dashboardUsers.active, true),
    ));
  return user ?? null;
}

export async function bindActiveUser(identity: Identity) {
  await getDb().update(dashboardUsers).set({ authUserId: identity.userId }).where(and(
    eq(dashboardUsers.email, identity.email),
    eq(dashboardUsers.active, true),
    isNull(dashboardUsers.authUserId),
  ));
  return findActiveUser(identity);
}

export async function listDashboardUsers() {
  return getDb().select({
    id: dashboardUsers.id,
    name: dashboardUsers.name,
    email: dashboardUsers.email,
    role: dashboardUsers.role,
    active: dashboardUsers.active,
  }).from(dashboardUsers).where(isNull(dashboardUsers.archivedAt))
    .orderBy(dashboardUsers.name, dashboardUsers.email);
}

export async function insertEmployee(name: string, email: string) {
  // The runtime has INSERT rights only for these two columns. The schema assigns the role.
  const [user] = await getDb().execute<{ id: string }>(sql`
    INSERT INTO public.dashboard_users (name, email) VALUES (${name}, ${email})
    ON CONFLICT (email) DO NOTHING RETURNING id
  `);
  return user ?? null;
}

export async function blockEmployee(id: string) {
  const [user] = await getDb().update(dashboardUsers).set({ active: false })
    .where(and(eq(dashboardUsers.id, id), eq(dashboardUsers.role, "medewerker"), eq(dashboardUsers.active, true)))
    .returning({ id: dashboardUsers.id });
  return user ?? null;
}

export async function archiveEmployee(id: string) {
  const [user] = await getDb().update(dashboardUsers).set({ archivedAt: sql`now()` })
    .where(and(
      eq(dashboardUsers.id, id),
      eq(dashboardUsers.role, "medewerker"),
      eq(dashboardUsers.active, false),
      isNull(dashboardUsers.archivedAt),
    )).returning({ id: dashboardUsers.id });
  return user ?? null;
}
