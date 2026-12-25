import { createPublicKey, verify, type JsonWebKey } from "node:crypto";
import { normalizeEmail } from "./input";

type NeonKey = JsonWebKey & { kid?: string; alg?: string };

// Managed Better Auth signs the timestamp and original body as a detached JWS.
export function verifiedSignupEmail(
  body: Buffer,
  headers: Headers,
  keys: NeonKey[],
  endpointId: string,
  now: number,
): string | null {
  const timestamp = headers.get("neon-better-auth-timestamp") ?? "";
  const eventId = headers.get("neon-better-auth-event-id");
  const kid = headers.get("neon-better-auth-signature-kid");
  const signature = headers.get("neon-better-auth-signature") ?? "";
  if (!/^\d{13}$/.test(timestamp) || Number(timestamp) < now - 300_000 ||
      Number(timestamp) > now + 30_000 || !eventId || !kid ||
      headers.get("neon-better-auth-event-type") !== "user.before_create") return null;
  const parts = /^([\w-]+)\.\.([\w-]{86})$/.exec(signature);
  if (!parts) return null;
  const key = keys.find((candidate) =>
    candidate.kid === kid && candidate.kty === "OKP" && candidate.crv === "Ed25519" &&
    (!candidate.alg || candidate.alg === "EdDSA"));
  if (!key) return null;

  try {
    const [, protectedHeader, encodedSignature] = parts;
    const metadata = JSON.parse(Buffer.from(protectedHeader, "base64url").toString("utf8"));
    if (metadata?.alg !== "EdDSA" || metadata.kid !== kid || metadata.crit || metadata.b64 === false) return null;
    const payload = Buffer.from(`${timestamp}.${body.toString("base64url")}`).toString("base64url");
    if (!verify(null, Buffer.from(`${protectedHeader}.${payload}`),
      createPublicKey({ key, format: "jwk" }), Buffer.from(encodedSignature, "base64url"))) return null;
    const event = JSON.parse(body.toString("utf8"));
    if (event?.event_id !== eventId || event.event_type !== "user.before_create" ||
        event.context?.endpoint_id !== endpointId) return null;
    return normalizeEmail(event.user?.email);
  } catch {
    return null;
  }
}
