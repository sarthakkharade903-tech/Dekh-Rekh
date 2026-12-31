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

const {
  DEVICE_AUTH_MAX_FAILURES,
  checkDeviceAuthRateLimit,
  clearDeviceAuthFailures,
  extractDeviceCredential,
  generateHighEntropyDeviceToken,
  hashDeviceToken,
  isMissingHardeningColumns,
  recordDeviceAuthFailure,
  resetDeviceAuthRateLimiterForTests,
} = await import("@/lib/deviceIngestAuth");

// 1. Rejects ?token= query parameter everywhere
const queryOnlyReq = new Request(
  "https://example.com/api/ingest/call-check?token=123456&phone=9876543210"
);
assert.equal(extractDeviceCredential(queryOnlyReq), null);
assert.equal(
  extractDeviceCredential(queryOnlyReq, {
    bodyToken: "123456",
    allowBodyToken: false,
  }),
  null
);
console.log("[PASS] ?token= query parameter and disallowed body token are rejected");

// 2. Accepts drk_ bearer tokens and 6-digit pairing codes via headers (and body only when allowed)
const rawToken = generateHighEntropyDeviceToken();
assert.match(rawToken, /^drk_[0-9a-f]{64}$/);
assert.match(hashDeviceToken(rawToken), /^[0-9a-f]{64}$/);
assert.notEqual(hashDeviceToken(rawToken), rawToken);

assert.deepEqual(
  extractDeviceCredential(
    new Request("https://example.com/api/ingest/call-check", {
      headers: { authorization: `Bearer ${rawToken}` },
    })
  ),
  { kind: "device_token", value: rawToken }
);
assert.deepEqual(
  extractDeviceCredential(
    new Request("https://example.com/api/ingest/scam-list", {
      headers: { "x-device-token": "123456" },
    })
  ),
  { kind: "pairing_code", value: "123456" }
);
assert.deepEqual(
  extractDeviceCredential(
    new Request("https://example.com/api/ingest/pair", { method: "POST" }),
    { bodyToken: "654321", allowBodyToken: true }
  ),
  { kind: "pairing_code", value: "654321" }
);
console.log("[PASS] extracts drk_ hashed tokens and pairing codes strictly per policy");

// 3. Rate limiter blocks after DEVICE_AUTH_MAX_FAILURES and clears on success
resetDeviceAuthRateLimiterForTests();
const ip = "203.0.113.10";
const t0 = 1_700_000_000_000;
for (let i = 0; i < DEVICE_AUTH_MAX_FAILURES - 1; i++) {
  recordDeviceAuthFailure(ip, t0 + i * 100);
  assert.equal(checkDeviceAuthRateLimit(ip, t0 + i * 100).blocked, false);
}
recordDeviceAuthFailure(ip, t0 + 2000);
const blocked = checkDeviceAuthRateLimit(ip, t0 + 2000);
assert.equal(blocked.blocked, true);
assert.ok(blocked.retryAfterSeconds > 0);
clearDeviceAuthFailures(ip);
assert.equal(checkDeviceAuthRateLimit(ip, t0 + 2500).blocked, false);
console.log("[PASS] per-client rate limiter blocks brute force and clears on valid auth");

// 4. Missing migration 010 detection
assert.equal(
  isMissingHardeningColumns({ code: "42703", message: "column token_hash does not exist" }),
  true
);
assert.equal(
  isMissingHardeningColumns({
    code: "PGRST204",
    message: "Could not find the 'pairing_expires_at' column in the schema cache",
  }),
  true
);
assert.equal(
  isMissingHardeningColumns({ code: "23505", message: "duplicate key" }),
  false
);
console.log("[PASS] detects missing migration 010 hardening columns accurately");

// 5. Ongoing ingest routes are header-only; pair route exchanges code for drk_ token
const callSrc = fs.readFileSync(path.join(REPO_ROOT, "src/app/api/ingest/call/route.ts"), "utf8");
const notifSrc = fs.readFileSync(
  path.join(REPO_ROOT, "src/app/api/ingest/notification/route.ts"),
  "utf8"
);
const pairSrc = fs.readFileSync(path.join(REPO_ROOT, "src/app/api/ingest/pair/route.ts"), "utf8");
const authSrc = fs.readFileSync(path.join(REPO_ROOT, "src/lib/deviceIngestAuth.ts"), "utf8");
const migrationSrc = fs.readFileSync(
  path.join(REPO_ROOT, "supabase/migrations/010_device_token_hardening.sql"),
  "utf8"
);

assert.ok(!authSrc.includes('searchParams.get("token")'));
assert.ok(callSrc.includes("authenticateDeviceToken(request)"));
assert.ok(notifSrc.includes("authenticateDeviceToken(request)"));
assert.ok(pairSrc.includes("generateHighEntropyDeviceToken()"));
assert.ok(pairSrc.includes("hashDeviceToken("));
assert.ok(pairSrc.includes("allowBodyToken: true"));
assert.match(migrationSrc, /add column if not exists token_hash text/i);
assert.match(migrationSrc, /add column if not exists pairing_expires_at timestamptz/i);
console.log("[PASS] ingest routes, pair exchange, and migration 010 match hardened contract");

console.log("\nALL 5 DEVICE INGEST AUTH TESTS PASSED!");
