import { createAuthServer, extractNeonAuthCookies, resolveNeonAuthLogging, type CookieOptions } from "@neon/auth/server";
import { appOrigin } from "./config";
import { normalizeEmail } from "./input";

export function neonAuthUrl(): URL {
  const value = process.env.NEON_AUTH_BASE_URL;
  if (!value) throw new Error("NEON_AUTH_BASE_URL ontbreekt.");
  const url = new URL(value);
  const local = !process.env.VERCEL_ENV && url.protocol === "http:" &&
    ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash ||
      (!local && (url.protocol !== "https:" || !url.hostname.endsWith(".neon.tech") || url.port))) {
    throw new Error("Ongeldige NEON_AUTH_BASE_URL.");
  }
  return url;
}

export function neonAuth(
  requestHeaders: Headers,
  getCookies = () => extractNeonAuthCookies(requestHeaders),
  setCookie: (name: string, value: string, options: CookieOptions) => void = () => {},
) {
  return createAuthServer({
    baseUrl: neonAuthUrl().toString().replace(/\/$/, ""),
    cookieSecret: process.env.NEON_AUTH_COOKIE_SECRET ?? "",
    sessionDataTtl: 1,
    log: resolveNeonAuthLogging({ logLevel: "silent" }),
    context: () => ({
      getCookies,
      setCookie,
      getHeader: (name) => requestHeaders.get(name),
      getOrigin: appOrigin,
      getFramework: () => "nextjs",
    }),
  });
}

export async function freshIdentity(auth: ReturnType<typeof neonAuth>) {
  const { data, error } = await auth.getSession({ query: { disableCookieCache: "true" } });
  if (error || data?.user?.emailVerified !== true || !data.session?.id ||
      !data.user.id || data.session.userId !== data.user.id) return null;
  const email = normalizeEmail(data.user.email);
  return email ? { sessionId: data.session.id, userId: data.user.id, email } : null;
}
