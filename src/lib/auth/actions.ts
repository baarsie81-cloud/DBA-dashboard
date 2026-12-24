"use server";

import { NEON_AUTH_COOKIE_PREFIX } from "@neon/auth/server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { appOrigin, IDLE_COOKIE_NAME, sameOrigin } from "./config";
import { neonAuth } from "./neon";

export async function logoutAction(): Promise<void> {
  const requestHeaders = await headers();
  if (!sameOrigin(requestHeaders)) return;
  const jar = await cookies();
  try {
    const { error } = await neonAuth(requestHeaders).signOut();
    if (error) console.warn("dba_auth_sign_out_failed");
  } catch {
    console.warn("dba_auth_sign_out_failed");
  }
  for (const { name } of jar.getAll()) {
    if (name.startsWith(NEON_AUTH_COOKIE_PREFIX) || name === IDLE_COOKIE_NAME) {
      jar.set(name, "", {
        httpOnly: true,
        secure: name.startsWith(NEON_AUTH_COOKIE_PREFIX) || appOrigin().startsWith("https:"),
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });
    }
  }
  redirect("/login");
}
