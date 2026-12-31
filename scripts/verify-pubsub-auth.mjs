import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { registerHooks } from "node:module";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const SRC_ROOT = path.join(REPO_ROOT, "src");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const targetNoExt = path.join(SRC_ROOT, specifier.slice(2));
      const candidateTs = `${targetNoExt}.ts`;
      const resolvedPath = fs.existsSync(candidateTs) ? candidateTs : targetNoExt;
      return nextResolve(pathToFileURL(resolvedPath).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { verifyPubSubWebhookAuth } = await import("@/lib/pubsubAuth");
const routeSrc = fs.readFileSync(
  path.join(REPO_ROOT, "src/app/api/gmail/pubsub/route.ts"),
  "utf8"
);

// 1. Fails closed (503) when GMAIL_PUBSUB_SECRET is unset or blank
for (const missing of [undefined, "", "   "]) {
  const req = new Request("https://example.com/api/gmail/pubsub", {
    method: "POST",
    headers: { "x-pubsub-secret": "anything" },
  });
  const res = verifyPubSubWebhookAuth(req, missing);
  assert.equal(res.ok, false);
  assert.equal(res.status, 503);
}
console.log("[PASS] fails closed with 503 when GMAIL_PUBSUB_SECRET is unset");

// 2. Rejects missing header, wrong header, and query-param-only secrets (403)
const secret = "test-webhook-secret-value";
for (const badReq of [
  new Request("https://example.com/api/gmail/pubsub", { method: "POST" }),
  new Request("https://example.com/api/gmail/pubsub", {
    method: "POST",
    headers: { "x-pubsub-secret": "wrong-secret" },
  }),
  new Request("https://example.com/api/gmail/pubsub?token=test-webhook-secret-value", {
    method: "POST",
  }),
  new Request("https://example.com/api/gmail/pubsub", {
    method: "POST",
    headers: { authorization: "Bearer wrong-secret" },
  }),
]) {
  const res = verifyPubSubWebhookAuth(badReq, secret);
  assert.equal(res.ok, false);
  assert.equal(res.status, 403);
}
console.log("[PASS] rejects missing, wrong, and query-param secrets with 403");

// 3. Accepts matching header secret via x-pubsub-secret or Authorization: Bearer
assert.deepEqual(
  verifyPubSubWebhookAuth(
    new Request("https://example.com/api/gmail/pubsub", {
      method: "POST",
      headers: { "x-pubsub-secret": secret },
    }),
    secret
  ),
  { ok: true }
);
assert.deepEqual(
  verifyPubSubWebhookAuth(
    new Request("https://example.com/api/gmail/pubsub", {
      method: "POST",
      headers: { authorization: `Bearer ${secret}` },
    }),
    secret
  ),
  { ok: true }
);
console.log("[PASS] accepts matching x-pubsub-secret and Authorization Bearer headers");

// 4. Route uses verifyPubSubWebhookAuth and never reads ?token=
assert.ok(routeSrc.includes("verifyPubSubWebhookAuth("));
assert.ok(!routeSrc.includes('searchParams.get("token")'));
console.log("[PASS] /api/gmail/pubsub route uses verifyPubSubWebhookAuth without query token");

console.log("\nALL 4 PUBSUB WEBHOOK AUTH TESTS PASSED!");
