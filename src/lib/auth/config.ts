export const DASHBOARD_HOME = "/in-behandeling";
export const IDLE_COOKIE_NAME = "dba_idle_v1";
export const SESSION_MAX_AGE_SECONDS = 60 * 60;

export function appOrigin(): string {
  const value = process.env.DBA_AUTH_ORIGIN;
  if (!value) throw new Error("DBA_AUTH_ORIGIN ontbreekt.");
  const url = new URL(value);
  const local = url.origin === value && url.protocol === "http:" &&
    ["localhost", "127.0.0.1"].includes(url.hostname) && !process.env.VERCEL_ENV;
  if (url.origin !== value || (url.protocol !== "https:" && !local)) {
    throw new Error("Ongeldige DBA_AUTH_ORIGIN.");
  }
  return value;
}

export function sameOrigin(headers: Headers): boolean {
  return headers.get("origin") === appOrigin();
}
