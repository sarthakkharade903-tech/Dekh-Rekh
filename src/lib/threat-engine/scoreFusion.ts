import type {
  RuleEngineResult,
  Stage4Verdict,
  ThreatIntelResult,
} from "@/lib/threat-engine/types";
import type { LocalizedText, RiskLevel } from "@/types/unityvault";

export function scoreToRiskLevel(score: number): RiskLevel {
  if (score >= 85) return "critical";
  if (score >= 65) return "high";
  if (score >= 35) return "medium";
  return "low";
}

export function fuseRiskSignals(params: {
  rules: RuleEngineResult;
  intel: ThreatIntelResult;
  ai: Stage4Verdict;
}): {
  finalScore: number;
  riskLevel: RiskLevel;
  mergedSignals: LocalizedText[];
} {
  const { rules, intel, ai } = params;

  // Deterministic + external evidence floor cannot be lowered by AI tricks
  const combinedFloor = Math.max(rules.hardFloor, intel.hardFloor);

  // Weighted blend: when external intel or rules fired, blend deterministically + AI;
  // when rules/intel are 0 (e.g., screenshot-only or novel social engineering), trust AI score.
  let blended = ai.aiScore;
  if (rules.ruleScore > 0 || intel.intelScore > 0) {
    const detScore = Math.min(100, rules.ruleScore + intel.intelScore);
    blended = Math.round(detScore * 0.48 + ai.aiScore * 0.52);
  }

  // If AI detected a higher contextual scam (e.g. screenshot/PDF/audio) than rules alone, don't pull it down below 85% of aiScore
  if (ai.aiScore > blended && rules.ruleScore === 0 && intel.intelScore === 0) {
    blended = ai.aiScore;
  } else if (ai.aiScore > blended + 20) {
    blended = Math.round(ai.aiScore * 0.8 + blended * 0.2);
  }

  const finalScore = Math.max(
    0,
    Math.min(100, Math.max(blended, combinedFloor))
  );

  // Deduplicate localized signals while keeping deterministic threat-intel hits first
  const seen = new Set<string>();
  const mergedSignals: LocalizedText[] = [];
  for (const sig of [
    ...intel.signals,
    ...rules.hits.map((h) => h.signal),
    ...ai.ruleSignals,
  ]) {
    const key = sig.en.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    mergedSignals.push(sig);
    if (mergedSignals.length >= 6) break;
  }

  return {
    finalScore,
    riskLevel: scoreToRiskLevel(finalScore),
    mergedSignals,
  };
}
