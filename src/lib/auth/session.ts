import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { findActiveUser } from "@/db/queries/dashboard-users";
import { appOrigin, DASHBOARD_HOME, IDLE_COOKIE_NAME, SESSION_MAX_AGE_SECONDS } from "./config";
import { issueActivity, readActivity } from "./idle";
import { freshIdentity, neonAuth } from "./neon";

function idleSecret(): string {
  return process.env.DBA_IDLE_COOKIE_SECRET ?? "";
}

export async function markActivity(sessionId: string): Promise<number> {
  const token = issueActivity(sessionId, idleSecret(), Date.now());
  (await cookies()).set(IDLE_COOKIE_NAME, token.value, {
    httpOnly: true,
    secure: appOrigin().startsWith("https:"),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return token.expiresAt;
}

export const getSession = cache(async () => {
  const cookie = (await cookies()).get(IDLE_COOKIE_NAME);
  if (!cookie) return null;
  const requestHeaders = await headers();
  try {
    const activity = readActivity(cookie.value, idleSecret(), Date.now());
    if (!activity) return null;
    const identity = await freshIdentity(neonAuth(requestHeaders));
    if (!identity || identity.sessionId !== activity.sessionId) return null;
    const user = await findActiveUser(identity);
    return user && { ...user, expiresAt: activity.exp * 1000, sessionId: identity.sessionId };
  } catch {
    console.warn("dba_auth_session_check_failed");
    return null;
  }
});

export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function requireManager() {
  const session = await requireSession();
  if (session.role !== "manager") notFound();
  return session;
}

export { DASHBOARD_HOME };
