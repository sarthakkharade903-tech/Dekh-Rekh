import crypto from "node:crypto";

function safeEqualSecret(actual: string, expected: string): boolean {
  const actualDigest = crypto.createHash("sha256").update(actual).digest();
  const expectedDigest = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(actualDigest, expectedDigest);
}

/**
 * Fail-closed webhook authentication for Google Cloud Pub/Sub push requests.
 * Accepts the secret only via request headers (`x-pubsub-secret` or
 * `Authorization: Bearer ...`), never via URL query parameters.
 */
export function verifyPubSubWebhookAuth(
  request: Request,
  rawExpectedSecret: string | undefined
): { ok: true } | { ok: false; status: 403 | 503; error: string } {
  const expectedSecret = rawExpectedSecret?.trim() ?? "";
  if (!expectedSecret) {
    return {
      ok: false,
      status: 503,
      error: "Pub/Sub webhook secret is not configured.",
    };
  }

  const headerSecret = request.headers.get("x-pubsub-secret")?.trim() ?? "";
  const authHeader = request.headers.get("authorization")?.trim() ?? "";
  const bearerSecret = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const presented = headerSecret || bearerSecret;

  if (!presented || !safeEqualSecret(presented, expectedSecret)) {
    return {
      ok: false,
      status: 403,
      error: "Forbidden",
    };
  }

  return { ok: true };
}
