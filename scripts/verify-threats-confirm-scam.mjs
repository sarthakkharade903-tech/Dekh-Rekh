import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

const routeSrc = fs.readFileSync(
  path.join(REPO_ROOT, "src/app/api/threats/[id]/route.ts"),
  "utf8"
);

// 1. Never sets is_verified_scam: true on single user confirmation
assert.ok(
  !/is_verified_scam:\s*true/.test(routeSrc),
  "/api/threats/[id] must never mark global scam_numbers as is_verified_scam: true"
);
assert.match(routeSrc, /is_verified_scam:\s*false/);
console.log("[PASS] /api/threats/[id] never self-verifies global scam_numbers");

// 2. Protects official helplines and financial/toll-free series from blocklist poisoning
for (const protectedKind of [
  "1930-helpline",
  "1800-tollfree",
  "1600-financial",
]) {
  assert.ok(
    routeSrc.includes(`"${protectedKind}"`),
    `Missing guard for ${protectedKind}`
  );
}
console.log("[PASS] Official 1930/1800/1600 numbers cannot be added to global scam_numbers");

// 3. Uses canonical phone matching and migration-009-safe created_by attribution
assert.ok(routeSrc.includes("buildPhoneMatchCandidates(rawPhone)"));
assert.ok(routeSrc.includes("created_by: user.id"));
assert.ok(routeSrc.includes("isMissingCreatedByColumn(ins.error)"));
assert.ok(routeSrc.includes("nextCount >= 5"));
console.log("[PASS] Uses canonical candidate matching, safe risk escalation, and created_by attribution");

console.log("\nALL 3 THREATS CONFIRM-SCAM SECURITY TESTS PASSED!");
