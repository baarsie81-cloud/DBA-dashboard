import { createHmac, timingSafeEqual } from "node:crypto";
import { SESSION_MAX_AGE_SECONDS } from "./config";

type Activity = { sessionId: string; exp: number };

function sign(payload: string, secret: string): Buffer {
  if (secret.length < 32) throw new Error("DBA_IDLE_COOKIE_SECRET ontbreekt of is te kort.");
  return createHmac("sha256", secret).update(payload).digest();
}

export function issueActivity(sessionId: string, secret: string, now: number) {
  const exp = Math.floor(now / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = Buffer.from(JSON.stringify({ sessionId, exp })).toString("base64url");
  return { value: `${payload}.${sign(payload, secret).toString("base64url")}`, expiresAt: exp * 1000 };
}

export function readActivity(value: string, secret: string, now: number): Activity | null {
  const match = /^([\w-]{1,2048})\.([\w-]{43})$/.exec(value);
  if (!match) return null;
  const [, payload, signature] = match;
  const expected = sign(payload, secret);
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const { sessionId, exp } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    const seconds = Math.floor(now / 1000);
    if (typeof sessionId !== "string" || !sessionId || !Number.isSafeInteger(exp) ||
        exp <= seconds || exp > seconds + SESSION_MAX_AGE_SECONDS) return null;
    return { sessionId, exp };
  } catch {
    return null;
  }
}
