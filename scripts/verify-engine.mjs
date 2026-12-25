import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { registerHooks } from "node:module";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const SRC_ROOT = path.join(REPO_ROOT, "src");

// Resolve `@/...` TypeScript path aliases and extensionless `.ts` imports natively
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const targetNoExt = path.join(SRC_ROOT, specifier.slice(2));
      const candidateTs = `${targetNoExt}.ts`;
      const candidateIndexTs = path.join(targetNoExt, "index.ts");
      const resolvedPath = fs.existsSync(candidateTs)
        ? candidateTs
        : fs.existsSync(candidateIndexTs)
          ? candidateIndexTs
          : targetNoExt;
      return nextResolve(pathToFileURL(resolvedPath).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { extractEntities } = await import("@/lib/threat-engine/extractors");
const { evaluateLocalPreFilter } = await import("@/lib/threat-engine/preFilter");
const { runDeterministicRules } = await import("@/lib/threat-engine/rulesEngine");
const { fuseRiskSignals } = await import("@/lib/threat-engine/scoreFusion");
const { analyzePhoneFormatAndSeries } = await import("@/lib/phoneSeries");

const corpus = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, "test-samples", "scam-corpus.json"), "utf8")
);

let failed = 0;

console.log("=== 1. Threat Engine Scenarios (0 API Keys) ===");
for (const sc of corpus.scenarios) {
  const combined = [sc.text, sc.phoneNumber ? `Caller: ${sc.phoneNumber}` : ""]
    .filter(Boolean)
    .join("\n");
  const entities = extractEntities(combined, sc.phoneNumber, sc.qrString);
  const pre = evaluateLocalPreFilter({
    source: sc.source,
    text: combined,
    entities,
    hasAttachments: false,
    hasQrString: Boolean(sc.qrString),
  });

  if (sc.expectSkipAi && !pre.skipAi) {
    console.error(`[FAIL] ${sc.id}: expected skipAi=true, got false (${pre.reason})`);
    failed++;
    continue;
  }
  if (!sc.expectSkipAi && pre.skipAi) {
    console.error(`[FAIL] ${sc.id}: Stage 1 wrongly skipped threat (${pre.reason})`);
    failed++;
    continue;
  }

  const rules = runDeterministicRules({ text: combined, entities });
  const emptyIntel = {
    urlChecks: [],
    scamNumberMatch: null,
    intelScore: 0,
    hardFloor: 0,
    signals: [],
    providersChecked: ["offline-verify"],
  };
  const mockAi = {
    aiScore: typeof sc.mockAiScore === "number" ? sc.mockAiScore : rules.ruleScore,
    verdict: rules.ruleScore >= 65 ? "scam" : rules.ruleScore >= 30 ? "suspicious" : "safe",
    title: { en: "Test", hi: "Test", mr: "Test" },
    scamCategory: rules.primaryCategory,
    ruleSignals: [],
    explanation: { en: "Test", hi: "Test", mr: "Test" },
    recommendedActions: [],
    followUpQuestions: { en: [], hi: [], mr: [] },
    usedFallback: true,
    provider: "deterministic-fallback",
  };
  const fused = fuseRiskSignals({ rules, intel: emptyIntel, ai: mockAi });
  const hitIds = rules.hits.map((h) => h.id);

  let ok = true;
  if (typeof sc.minScore === "number" && fused.finalScore < sc.minScore) ok = false;
  if (typeof sc.maxScore === "number" && fused.finalScore > sc.maxScore) ok = false;
  for (const expectedRule of sc.expectRules ?? []) {
    if (!hitIds.includes(expectedRule)) ok = false;
  }
  if (sc.expectRules && sc.expectRules.length === 0 && hitIds.length > 0) ok = false;
  if (sc.expectSignalSubstring) {
    const joined = fused.mergedSignals.map((s) => s.en).join(" ");
    if (!joined.includes(sc.expectSignalSubstring)) ok = false;
  }

  if (ok) {
    console.log(
      `[PASS] ${sc.id} -> skipAi=${pre.skipAi}, score=${fused.finalScore} (${fused.riskLevel}), hits=[${hitIds.join(", ")}]`
    );
  } else {
    console.error(
      `[FAIL] ${sc.id} -> skipAi=${pre.skipAi}, score=${fused.finalScore}, hits=[${hitIds.join(", ")}]`
    );
    failed++;
  }
}

console.log("\n=== 2. Phone Series & Toll-Free Checks ===");
for (const tc of corpus.phoneSeries) {
  const res = analyzePhoneFormatAndSeries(tc.input);
  const ok = res.kind === tc.expectKind && res.badgeTone === tc.expectTone;
  if (ok) {
    console.log(`[PASS] ${tc.input} -> ${res.kind} (${res.badgeTone})`);
  } else {
    console.error(
      `[FAIL] ${tc.input} -> expected ${tc.expectKind}/${tc.expectTone}, got ${res.kind}/${res.badgeTone}`
    );
    failed++;
  }
}

const total = corpus.scenarios.length + corpus.phoneSeries.length;
if (failed > 0) {
  console.error(`\n${failed} of ${total} verification check(s) FAILED.`);
  process.exit(1);
}
console.log(`\nALL ${total} ENGINE & PHONE-SERIES CHECKS PASSED!`);
