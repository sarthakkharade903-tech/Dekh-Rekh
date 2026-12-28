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
  hasActiveFamilyRecipients,
  SAVED_ONLY_NO_FAMILY_BTN,
  SAVED_WITHOUT_FAMILY_BADGE,
  SHARED_WITH_FAMILY_BADGE,
} = await import("@/lib/familySharing");

const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), "utf8");

// 1. Only active non-self members with iShareWithThem=true count as family recipients
assert.equal(hasActiveFamilyRecipients([]), false, "0 members must be false");
assert.equal(
  hasActiveFamilyRecipients([{ isSelf: true, status: "active", iShareWithThem: true }]),
  false,
  "self-only member must be false"
);
assert.equal(
  hasActiveFamilyRecipients([
    { isSelf: true, status: "active", iShareWithThem: true },
    { isSelf: false, status: "pending", iShareWithThem: true },
  ]),
  false,
  "pending invite must be false"
);
assert.equal(
  hasActiveFamilyRecipients([
    { isSelf: true, status: "active", iShareWithThem: true },
    { isSelf: false, status: "active", iShareWithThem: false },
  ]),
  false,
  "active link with sharing paused must be false"
);
assert.equal(
  hasActiveFamilyRecipients([
    { isSelf: true, status: "active", iShareWithThem: true },
    { isSelf: false, status: "active", iShareWithThem: true },
  ]),
  true,
  "active non-self member with iShareWithThem=true must be true"
);
console.log("[PASS] hasActiveFamilyRecipients strictly requires active non-self link with sharing enabled");

// 2. Honest EN/HI/MR badge wording when 0 active family links exist
for (const lang of ["en", "hi", "mr"]) {
  assert.ok(!/shared with family|साझा|शेअर/i.test(SAVED_WITHOUT_FAMILY_BADGE[lang]));
  assert.ok(!/shared with family|भेजा गया|पाठवले/i.test(SAVED_ONLY_NO_FAMILY_BTN[lang]));
  assert.ok(SHARED_WITH_FAMILY_BADGE[lang].length > 0);
}
console.log("[PASS] EN/HI/MR no-family badges never claim item was shared");

// 3. UI & Provider gate 'Shared With Family Circle' on hasActiveFamilyRecipients(members)
const cardSrc = read("src/components/AnalysisResultCard.tsx");
assert.ok(cardSrc.includes("hasActiveFamilyRecipients(members)"));
assert.ok(!cardSrc.includes('"Saved & Shared With Family Circle"'), "unconditional hardcoded badge must be removed");
assert.ok(cardSrc.includes("SAVED_WITHOUT_FAMILY_BADGE"));
assert.ok(cardSrc.includes("SAVED_ONLY_NO_FAMILY_BTN"));

const providerSrc = read("src/components/UnityVaultProvider.tsx");
assert.ok(providerSrc.includes("hasActiveFamilyRecipients(members)"));
assert.ok(providerSrc.includes("Link a family member in Family Circle to share alerts."));
console.log("[PASS] AnalysisResultCard and UnityVaultProvider gate family-shared wording on active recipients");

console.log("\nALL 3 BUG-2 FAMILY-SHARING TESTS PASSED!");
