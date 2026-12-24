import assert from "node:assert/strict";
import { generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { test } from "node:test";
import { issueActivity, readActivity } from "../src/lib/auth/idle";
import { normalizeEmail } from "../src/lib/auth/input";
import { verifiedSignupEmail } from "../src/lib/auth/neon-webhook";

const now = 1_798_000_000_000;
const secret = randomBytes(32).toString("base64");

test("one hour of inactivity, an expired marker cannot be renewed", () => {
  const { value, expiresAt } = issueActivity("provider-session", secret, now);
  assert.equal(expiresAt, now + 3_600_000);
  assert.equal(readActivity(value, secret, expiresAt - 1)?.sessionId, "provider-session");
  assert.equal(readActivity(value, secret, expiresAt), null);
  const extended = issueActivity("provider-session", secret, now + 60_000);
  assert.equal(extended.expiresAt, expiresAt + 60_000);
});

test("modified, unrelated and old shared session payloads are refused", () => {
  const { value } = issueActivity("provider-session", secret, now);
  const [payload, signature] = value.split(".");
  assert.equal(readActivity(value, "different".repeat(4), now), null);
  assert.equal(readActivity(`x${payload}.${signature}`, secret, now), null);
  assert.equal(readActivity(Buffer.from(JSON.stringify({ username: "legacy" })).toString("base64url"), secret, now), null);
  assert.equal(readActivity(value, secret, now - 60_000), null);
});

test("email has one canonical key and invalid input cannot become a key", () => {
  assert.equal(normalizeEmail("  Persoon@Voorbeeld.INVALID "), "persoon@voorbeeld.invalid");
  assert.equal(normalizeEmail("x @voorbeeld.invalid"), null);
  assert.equal(normalizeEmail({ email: "persoon@voorbeeld.invalid" }), null);
});

test("signup accepts the matching signed event and rejects alteration, other branch and expired signatures", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const key = { ...publicKey.export({ format: "jwk" }), kid: "local-key" };
  const event = {
    event_id: "synthetic-event",
    event_type: "user.before_create",
    user: { email: "Medewerker@Voorbeeld.INVALID" },
    context: { endpoint_id: "ep-test" },
  };
  const body = Buffer.from(JSON.stringify(event));
  const protectedHeader = Buffer.from(JSON.stringify({ alg: "EdDSA", kid: key.kid })).toString("base64url");
  const signedBody = Buffer.from(`${now}.${body.toString("base64url")}`).toString("base64url");
  const signature = sign(null, Buffer.from(`${protectedHeader}.${signedBody}`), privateKey).toString("base64url");
  const headers = new Headers({
    "neon-better-auth-timestamp": String(now),
    "neon-better-auth-event-id": event.event_id,
    "neon-better-auth-event-type": event.event_type,
    "neon-better-auth-signature-kid": key.kid,
    "neon-better-auth-signature": `${protectedHeader}..${signature}`,
  });
  assert.equal(verifiedSignupEmail(body, headers, [key], "ep-test", now), "medewerker@voorbeeld.invalid");
  assert.equal(verifiedSignupEmail(body, headers, [key], "ep-other", now), null);
  assert.equal(verifiedSignupEmail(body, headers, [key], "ep-test", now + 300_001), null);
  assert.equal(verifiedSignupEmail(Buffer.from(body.toString().replace("Medewerker", "Ander")), headers, [key], "ep-test", now), null);
  assert.equal(verifiedSignupEmail(body, new Headers(), [key], "ep-test", now), null);
});
