import { cookies } from "next/headers";
import { after } from "next/server";
import type { CookieOptions } from "@neon/auth/server";
import { bindActiveUser, isAllowedEmail } from "@/db/queries/dashboard-users";
import { sameOrigin } from "@/lib/auth/config";
import { normalizeEmail } from "@/lib/auth/input";
import { freshIdentity, neonAuth } from "@/lib/auth/neon";
import { markActivity } from "@/lib/auth/session";

const headers = { "Cache-Control": "no-store" };
const accepted = () => Response.json({ ok: true }, { headers, status: 202 });
const invalidCode = () => Response.json({ ok: false }, { headers, status: 400 });

export async function POST(request: Request) {
  try {
    if (!sameOrigin(request.headers)) return new Response(null, { headers, status: 403 });
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json" ||
        Number(request.headers.get("content-length")) > 1024) return invalidCode();
    const raw = await request.text();
    if (raw.length > 1024) return invalidCode();
    const body = JSON.parse(raw);
    const email = normalizeEmail(body?.email);

    if (body?.step === "request") {
      if (email) after(async () => {
        try {
          if (!await isAllowedEmail(email)) return;
          const { error } = await neonAuth(request.headers, () => "")
            .emailOtp.sendVerificationOtp({ email, type: "sign-in" });
          if (error) console.warn("dba_otp_delivery_failed");
        } catch {
          console.warn("dba_otp_delivery_failed");
        }
      });
      return accepted();
    }

    if (body?.step !== "verify" || !email || typeof body.code !== "string" ||
        !/^\d{6}$/.test(body.code)) return invalidCode();

    // Start from an empty cookie set. Only an OTP session created by this request can be adopted.
    const issued = new Map<string, { value: string; options: CookieOptions }>();
    const auth = neonAuth(request.headers,
      () => [...issued].map(([name, { value }]) => `${name}=${value}`).join("; "),
      (name, value, options) => issued.set(name, { value, options }),
    );
    const { data, error } = await auth.signIn.emailOtp({ email, otp: body.code });
    if (error || !data?.user || issued.size === 0) return invalidCode();
    const identity = await freshIdentity(auth);
    if (!identity || identity.userId !== data.user.id || identity.email !== email ||
        !await bindActiveUser(identity)) return invalidCode();

    await markActivity(identity.sessionId);
    const jar = await cookies();
    for (const [name, { value, options }] of issued) jar.set(name, value, options);
    return Response.json({ ok: true }, { headers });
  } catch {
    return invalidCode();
  }
}
