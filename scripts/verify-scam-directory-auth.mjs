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
  canMutateScamRecord,
  isMissingCreatedByColumn,
  resolveUserReportedRiskLevel,
} = await import("@/lib/scamDirectoryAuth");

const routeSrc = fs.readFileSync(
  path.join(REPO_ROOT, "src/app/api/calls/report/route.ts"),
  "utf8"
);
const panelSrc = fs.readFileSync(
  path.join(REPO_ROOT, "src/components/CallIntelligencePanel.tsx"),
  "utf8"
);
const migrationSrc = fs.readFileSync(
  path.join(REPO_ROOT, "supabase/migrations/009_scam_numbers_ownership.sql"),
  "utf8"
);

// 1. resolveUserReportedRiskLevel validates and caps user single-report risk
assert.deepEqual(resolveUserReportedRiskLevel(undefined, "medium"), {
  ok: true,
  riskLevel: "medium",
});
assert.deepEqual(resolveUserReportedRiskLevel("low", "high"), {
  ok: true,
  riskLevel: "low",
});
assert.deepEqual(resolveUserReportedRiskLevel("high", "medium"), {
  ok: true,
  riskLevel: "high",
});
assert.deepEqual(resolveUserReportedRiskLevel("critical", "medium"), {
  ok: true,
  riskLevel: "high",
});
assert.equal(resolveUserReportedRiskLevel("extreme", "high").ok, false);
assert.equal(resolveUserReportedRiskLevel(123, "high").ok, false);
console.log("[PASS] resolveUserReportedRiskLevel validates input and caps critical -> high");

// 2. canMutateScamRecord enforces owner-only unverified edits/deletes
assert.equal(
  canMutateScamRecord({ created_by: "user-1", is_verified_scam: false }, "user-1"),
  true
);
assert.equal(
  canMutateScamRecord({ created_by: "user-1", is_verified_scam: false }, "user-2"),
  false
);
assert.equal(
  canMutateScamRecord({ created_by: null, is_verified_scam: false }, "user-1"),
  false
);
assert.equal(
  canMutateScamRecord({ created_by: "user-1", is_verified_scam: true }, "user-1"),
  false
);
assert.equal(
  canMutateScamRecord({ created_by: "user-1", is_verified_scam: false }, ""),
  false
);
console.log("[PASS] canMutateScamRecord blocks non-owners, global rows, and verified entries");

// 3. isMissingCreatedByColumn handles Postgres/PostgREST schema-pending errors
assert.equal(isMissingCreatedByColumn({ code: "42703", message: "column created_by does not exist" }), true);
assert.equal(isMissingCreatedByColumn({ code: "PGRST204", message: "Could not find the 'created_by' column in the schema cache" }), true);
assert.equal(isMissingCreatedByColumn({ code: "23505", message: "duplicate key value" }), false);
console.log("[PASS] isMissingCreatedByColumn accurately detects missing migration 009");

// 4. Route forces is_verified_scam: false, checks ownership, and never overwrites existing rows on POST
assert.match(routeSrc, /is_verified_scam:\s*false/);
assert.ok(!routeSrc.includes("Boolean(body.isVerifiedScam)"));
assert.ok(!routeSrc.includes("updates.is_verified_scam"));
assert.ok((routeSrc.match(/canMutateScamRecord\(/g) ?? []).length >= 3);
assert.ok((routeSrc.match(/isMissingCreatedByColumn\(/g) ?? []).length >= 4);
assert.ok((routeSrc.match(/\.eq\("created_by",\s*user\.id\)/g) ?? []).length >= 2);
const existingUpdateMatch = routeSrc.match(/if\s*\(existing\)\s*\{([\s\S]*?)return NextResponse\.json/);
assert.ok(existingUpdateMatch, "Missing existing-row POST branch");
assert.ok(!existingUpdateMatch[1].includes("category:"));
assert.ok(!existingUpdateMatch[1].includes("notes:"));
assert.ok(!existingUpdateMatch[1].includes("is_verified_scam:"));
console.log("[PASS] /api/calls/report enforces ownership, fail-closed checks, and safe POST increments");

// 5. UI hides Edit/Delete without canManage and removes Verified Scam checkbox
assert.ok(panelSrc.includes("{entry.canManage && ("));
assert.ok(!panelSrc.includes("Verified Scam"));
assert.ok(!panelSrc.includes("isVerifiedScam: editVerified"));
assert.match(migrationSrc, /add column if not exists created_by uuid/i);
console.log("[PASS] CallIntelligencePanel and migration 009 align with ownership rules");

console.log("\nALL 5 SCAM DIRECTORY AUTH TESTS PASSED!");
