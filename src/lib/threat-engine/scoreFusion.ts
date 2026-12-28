import type {
  RuleEngineResult,
  Stage4Verdict,
  ThreatIntelResult,
} from "@/lib/threat-engine/types";
import type { LocalizedText, RiskLevel } from "@/types/unityvault";

type SignalBucket =
  | "url_domain"
  | "urgency_lure"
  | "impersonation_phone"
  | "credential_malware"
  | "upi_payment"
  | "email_auth";

function classifyRuleBucket(ruleId: string): SignalBucket {
  if (
    ruleId.startsWith("shortener-") ||
    ruleId.startsWith("ip-host-") ||
    ruleId.startsWith("punycode-") ||
    ruleId.startsWith("typosquat-") ||
    ruleId.startsWith("risky-tld-brand-")
  ) {
    return "url_domain";
  }
  if (ruleId.startsWith("upi-")) {
    return "upi_payment";
  }
  if (
    ruleId === "email-free-domain-brand-spoof" ||
    ruleId === "email-reply-to-mismatch" ||
    ruleId === "email-auth-fail" ||
    ruleId === "email-dangerous-attachment"
  ) {
    return "email_auth";
  }
  if (
    ruleId === "personal-mobile-impersonation" ||
    ruleId === "trai-140-promo" ||
    ruleId === "authority-keyword" ||
    ruleId === "digital-arrest" ||
    ruleId === "fake-customer-care"
  ) {
    return "impersonation_phone";
  }
  if (
    ruleId === "credential-harvest" ||
    ruleId === "remote-screen-share" ||
    ruleId === "apk-sideload" ||
    ruleId === "wedding-apk-disguise" ||
    ruleId === "prompt-injection"
  ) {
    return "credential_malware";
  }
  return "urgency_lure";
}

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
  bareUnknownPhone?: boolean;
}): {
  finalScore: number;
  riskLevel: RiskLevel;
  mergedSignals: LocalizedText[];
} {
  const { rules, intel, ai, bareUnknownPhone = false } = params;

  const buckets = new Set<SignalBucket>();
  for (const hit of rules.hits) {
    buckets.add(classifyRuleBucket(hit.id));
  }
  if (intel.urlChecks.some((u) => u.isMalicious)) {
    buckets.add("url_domain");
  }
  if (intel.scamNumberMatch) {
    buckets.add("impersonation_phone");
  }

  // Compound boost when 2+ distinct scam signal categories trigger together
  const synergyFloor = buckets.size >= 3 ? 76 : buckets.size >= 2 ? 68 : 0;

  // Deterministic + external evidence + synergy floor cannot be lowered by AI tricks
  const combinedFloor = Math.max(rules.hardFloor, intel.hardFloor, synergyFloor);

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

  const hasCorroboratingEvidence =
    rules.ruleScore > 0 ||
    rules.hardFloor > 0 ||
    rules.hits.length > 0 ||
    intel.intelScore > 0 ||
    intel.hardFloor > 0 ||
    Boolean(intel.scamNumberMatch) ||
    intel.urlChecks.some((u) => u.isMalicious);

  let finalScore = Math.max(0, Math.min(100, Math.max(blended, combinedFloor)));
  // A plain unknown 10-digit mobile number with zero corroborating evidence
  // must never be escalated to medium/high/critical by AI speculation alone.
  if (bareUnknownPhone && !hasCorroboratingEvidence) {
    finalScore = Math.min(finalScore, 15);
  }

  // Deduplicate localized signals while keeping deterministic threat-intel hits first
  const seen = new Set<string>();
  const mergedSignals: LocalizedText[] = [];
  const candidateSignals: LocalizedText[] = [
    ...intel.signals,
    ...rules.hits.map((h) => h.signal),
    ...ai.ruleSignals,
  ];
  if (synergyFloor > 0) {
    candidateSignals.push({
      en: `Compound risk boost: ${buckets.size} distinct fraud categories triggered together`,
      hi: `संयुक्त जोखिम चेतावनी: एक साथ ${buckets.size} अलग-अलग धोखाधड़ी संकेत मिले`,
      mr: `संयुक्त धोका इशारा: एकाच वेळी ${buckets.size} वेगवेगळ्या फसवणुकीचे संकेत आढळले`,
    });
  }

  for (const sig of candidateSignals) {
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
