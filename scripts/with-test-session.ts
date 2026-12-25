/** Synthetic request context for the database-free query verifier. */
import "next/dist/server/node-environment";
import { randomBytes } from "node:crypto";
import { workAsyncStorage } from "next/dist/server/app-render/work-async-storage.external";
import { workUnitAsyncStorage } from "next/dist/server/app-render/work-unit-async-storage.external";
import { RequestCookies } from "next/dist/server/web/spec-extension/cookies";
import { NEON_AUTH_SESSION_COOKIE_NAME } from "@neon/auth/server";
import { IDLE_COOKIE_NAME } from "../src/lib/auth/config";
import { issueActivity } from "../src/lib/auth/idle";

export async function withTestSession<T>(run: () => Promise<T>): Promise<T> {
  const localOrigin = "http://127.0.0.1:9";
  const config = {
    DBA_AUTH_ORIGIN: localOrigin,
    NEON_AUTH_BASE_URL: localOrigin,
    NEON_AUTH_COOKIE_SECRET: randomBytes(32).toString("hex"),
    DBA_IDLE_COOKIE_SECRET: randomBytes(32).toString("hex"),
  };
  const old = Object.fromEntries(Object.keys(config).map(key => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  const sessionId = "synthetic-provider-session";
  const token = issueActivity(sessionId, config.DBA_IDLE_COOKIE_SECRET, Date.now());
  const headers = new Headers({
    cookie: `${IDLE_COOKIE_NAME}=${token.value}; ${NEON_AUTH_SESSION_COOKIE_NAME}=synthetic-cookie`,
  });
  const cookies = new RequestCookies(headers);
  const work = { route: "/__verification", isStaticGeneration: false } as unknown as Parameters<typeof workAsyncStorage.run>[0];
  const request = { type: "request", phase: "render", cookies, headers } as unknown as Parameters<typeof workUnitAsyncStorage.run>[0];
  try {
    Object.assign(process.env, config);
    globalThis.fetch = async (input) => {
      if (String(input) !== `${localOrigin}/get-session?disableCookieCache=true`) {
        throw new Error("Onverwachte netwerkoproep bij controle van hypotheekverdeling.");
      }
      return Response.json({
        user: { id: "synthetic-provider-user", email: "fixture@example.invalid", emailVerified: true },
        session: { id: sessionId, userId: "synthetic-provider-user" },
      });
    };
    return await workAsyncStorage.run(work, () => workUnitAsyncStorage.run(request, run));
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, previous] of Object.entries(old)) {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    }
  }
}
