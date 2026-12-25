import { isAllowedEmail } from "@/db/queries/dashboard-users";
import { neonAuthUrl } from "@/lib/auth/neon";
import { verifiedSignupEmail } from "@/lib/auth/neon-webhook";

const maxBodyBytes = 32_768;
const reply = (allowed: boolean) => Response.json({ allowed }, { headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  try {
    if (request.headers.get("neon-better-auth-event-type") !== "user.before_create" ||
        !request.headers.get("neon-better-auth-signature") ||
        Number(request.headers.get("content-length")) > maxBodyBytes) return reply(false);
    const body = Buffer.from(await request.arrayBuffer());
    if (body.length > maxBodyBytes) return reply(false);
    const base = neonAuthUrl();
    const jwks = await fetch(`${base.href.replace(/\/$/, "")}/.well-known/jwks.json`, {
      next: { revalidate: 60 },
      redirect: "error",
      signal: AbortSignal.timeout(2000),
    });
    if (!jwks.ok) return reply(false);
    const { keys } = await jwks.json();
    if (!Array.isArray(keys)) return reply(false);
    const email = verifiedSignupEmail(body, request.headers, keys, base.hostname.split(".")[0], Date.now());
    return reply(email !== null && await isAllowedEmail(email));
  } catch {
    return reply(false);
  }
}
