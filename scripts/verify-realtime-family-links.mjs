import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

const providerSrc = fs.readFileSync(
  path.join(REPO_ROOT, "src/components/UnityVaultProvider.tsx"),
  "utf8"
);
const migrationSrc = fs.readFileSync(
  path.join(REPO_ROOT, "supabase/migrations/008_realtime_family_links.sql"),
  "utf8"
);

// 1. Subscribes to family_links changes without local mutation cooldown
const familyLinksSubMatch = providerSrc.match(
  /\.on\(\s*"postgres_changes",\s*\{[\s\S]*?table:\s*"family_links"[\s\S]*?\}\s*,\s*\(\)\s*=>\s*\{([\s\S]*?)\}\s*\)/
);
assert.ok(familyLinksSubMatch, "Missing family_links postgres_changes subscription");
assert.match(familyLinksSubMatch[0], /event:\s*"\*"/);
assert.match(familyLinksSubMatch[1], /refreshWorkspace\(\)/);
assert.ok(
  !familyLinksSubMatch[1].includes("lastLocalMutationAtRef"),
  "family_links listener must not be suppressed by threat_events cooldown"
);
console.log("[PASS] UnityVaultProvider subscribes to family_links without cooldown suppression");

// 2. Prunes stale selectedThreatId and selectedMemberId before URL ?threat= override
const pruneThreatIdx = providerSrc.indexOf("setSelectedThreatId((prev) =>");
const pruneMemberIdx = providerSrc.indexOf("setSelectedMemberId((prev) =>");
const urlThreatParamIdx = providerSrc.indexOf('params.get("threat")');
assert.ok(pruneThreatIdx !== -1, "Missing stale selectedThreatId pruning");
assert.ok(pruneMemberIdx !== -1, "Missing stale selectedMemberId pruning");
assert.ok(
  pruneThreatIdx < urlThreatParamIdx && pruneMemberIdx < urlThreatParamIdx,
  "Stale selection pruning must run before URL ?threat= param handling"
);
console.log("[PASS] refreshWorkspace prunes stale selectedThreatId and selectedMemberId");

// 3. Migration 008 idempotently publishes family_links with safe PK-only replica identity
assert.match(migrationSrc, /pubname\s*=\s*'supabase_realtime'/i);
assert.match(migrationSrc, /tablename\s*=\s*'family_links'/i);
assert.match(
  migrationSrc,
  /alter\s+publication\s+supabase_realtime\s+add\s+table\s+public\.family_links/i
);
assert.ok(
  !/alter\s+table\s+public\.family_links\s+replica\s+identity\s+full/i.test(migrationSrc),
  "Migration 008 must not enable replica identity full on family_links"
);
console.log("[PASS] Migration 008 publishes family_links without exposing full deleted rows");

console.log("\nALL 3 REALTIME FAMILY-LINKS SYNC TESTS PASSED!");
