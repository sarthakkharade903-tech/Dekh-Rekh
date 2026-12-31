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

const { extractEntities } = await import("@/lib/threat-engine/extractors");
const { runDeterministicRules } = await import("@/lib/threat-engine/rulesEngine");
const { fuseRiskSignals } = await import("@/lib/threat-engine/scoreFusion");
const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), "utf8");

// 1. Reproduce 1401234567 -> score=12 (low) with deterministic rule hit (trai-140-promo)
{
  const entities = extractEntities("Incoming call check for number 1401234567", "1401234567");
  const rules = runDeterministicRules({ text: "Incoming call check for number 1401234567", entities });
  const fused = fuseRiskSignals({
    rules,
    intel: {
      urlChecks: [],
      scamNumberMatch: null,
      intelScore: 0,
      hardFloor: 0,
      signals: [],
      providersChecked: ["offline"],
    },
    ai: {
      aiScore: 10,
      verdict: "safe",
      title: { en: "140 Promo", hi: "140 प्रचार", mr: "140 जाहिरात" },
      scamCategory: { en: "Promo", hi: "प्रचार", mr: "जाहिरात" },
      ruleSignals: [],
      explanation: { en: "Promo", hi: "प्रचार", mr: "जाहिरात" },
      recommendedActions: [],
      followUpQuestions: { en: [], hi: [], mr: [] },
      usedFallback: true,
      provider: "deterministic-fallback",
    },
  });
  assert.ok(rules.hits.some((h) => h.id === "trai-140-promo"), "1401234567 must match trai-140-promo");
  assert.ok(fused.finalScore < 20 && fused.riskLevel === "low", `expected score < 20 low, got ${fused.finalScore} (${fused.riskLevel})`);
  console.log(`[PASS] 1401234567 reproduces score=${fused.finalScore}/100 (${fused.riskLevel}) with trai-140-promo`);
}

// 2. RiskBadge must NEVER treat score < 20 as "Verified Safe" / "सुरक्षित" unless verified=true
const badgeSrc = read("src/components/RiskBadge.tsx");
assert.ok(
  !badgeSrc.includes("score < 20"),
  "RiskBadge must NOT infer Verified Safe from score < 20"
);
assert.ok(
  badgeSrc.includes("verified = false"),
  "RiskBadge must default verified=false"
);
assert.ok(
  badgeSrc.includes('const isVerifiedSafe = verified && level === "low";'),
  "RiskBadge must require explicit verified=true AND level=low"
);
// Ensure EN/HI/MR labels use Low Risk (RISK_LABELS.low) when unverified, and Verified Safe / सत्यापित सुरक्षित only when verified
assert.ok(badgeSrc.includes('pickText(RISK_LABELS[level], language)'));
assert.ok(badgeSrc.includes('"Verified Safe"'));
assert.ok(badgeSrc.includes('"सत्यापित सुरक्षित"'));
console.log("[PASS] RiskBadge shows Low Risk (EN/HI/MR) for unverified score < 20 items");

// 3. Only whitelist_safe in AnalysisResultCard passes verified={true}
const cardSrc = read("src/components/AnalysisResultCard.tsx");
assert.ok(cardSrc.includes('verified={result.decision === "whitelist_safe"}'));
for (const file of [
  "src/components/CallIntelligencePanel.tsx",
  "src/components/HelplineDrawer.tsx",
  "src/components/ModuleWorkspaceView.tsx",
  "src/components/ThreatInspectionDrawer.tsx",
  "src/components/UnifiedDashboardView.tsx",
]) {
  const src = read(file);
  assert.ok(!src.includes("verified={true}"), `${file} must not mark unverified rows as verified={true}`);
}
console.log("[PASS] Only explicit whitelist_safe matches receive verified={true}");

console.log("\nALL 3 LIVE-QA BUG-2 BADGE TESTS PASSED!");
