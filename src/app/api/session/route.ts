import { sameOrigin } from "@/lib/auth/config";
import { getSession, markActivity } from "@/lib/auth/session";

const headers = { "Cache-Control": "no-store" };
const expired = () => Response.json({ error: "Log opnieuw in." }, { status: 401, headers });

export async function GET() {
  const session = await getSession();
  return session ? Response.json({ expiresAt: session.expiresAt }, { headers }) : expired();
}

export async function POST(request: Request) {
  if (!sameOrigin(request.headers)) return new Response(null, { status: 403, headers });
  const session = await getSession();
  if (!session) return expired();
  const expiresAt = await markActivity(session.sessionId);
  return Response.json({ expiresAt }, { headers });
}
