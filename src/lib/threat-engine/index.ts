import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dispatchThreatPushNotifications } from "@/lib/pushDispatcher";
import {
  attachSignedVaultUrls,
  uploadAttachmentsToVault,
} from "@/lib/scanVaultStorage";
import {
  extractEntities,
  redactSensitiveText,
} from "@/lib/threat-engine/extractors";
import { runGeminiMultimodalStage } from "@/lib/threat-engine/geminiAnalyzer";
import { evaluateLocalPreFilter } from "@/lib/threat-engine/preFilter";
import { runDeterministicRules } from "@/lib/threat-engine/rulesEngine";
import {
  fuseRiskSignals,
  scoreToRiskLevel,
} from "@/lib/threat-engine/scoreFusion";
import { runThreatIntelStage } from "@/lib/threat-engine/threatIntel";
import type {
  AnalysisPipelineResult,
  AnalyzeRequestInput,
  Stage4Verdict,
  StageTraceItem,
  ThreatIntelResult,
} from "@/lib/threat-engine/types";
import { parseUpiLinks } from "@/lib/threat-engine/upiParser";
import { checkTrustedWhitelist } from "@/lib/threat-engine/whitelistCheck";
import {
  buildUnknownCallerContent,
  isBareUnknownMobileCheck,
} from "@/lib/unknownCaller";
import { parseUpiAmount } from "@/lib/upiPreview";
import type { ThreatIndicators } from "@/types/unityvault";

interface CachedStage3And4 {
  expiresAt: number;
  intel: ThreatIntelResult;
  ai: Stage4Verdict;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const analysisCache = new Map<string, CachedStage3And4>();

function pruneCache() {
  const now = Date.now();
  for (const [k, v] of analysisCache.entries()) {
    if (v.expiresAt <= now) {
      analysisCache.delete(k);
    }
  }
  if (analysisCache.size > 150) {
    const oldestKey = analysisCache.keys().next().value;
    if (oldestKey) analysisCache.delete(oldestKey);
  }
}

function buildCacheKey(input: AnalyzeRequestInput): string {
  const hash = createHash("sha256");
  hash.update(input.source);
  hash.update("\n");
  hash.update((input.text ?? "").trim());
  hash.update("\n");
  hash.update((input.senderLabel ?? "").trim());
  hash.update("\n");
  hash.update((input.phoneNumber ?? "").trim());
  hash.update("\n");
  hash.update((input.qrString ?? "").trim());
  hash.update("\n");
  hash.update((input.subject ?? "").trim());
  for (const att of input.attachments ?? []) {
    hash.update(att.mimeType);
    hash.update(att.dataBase64.slice(0, 512));
    hash.update(String(att.dataBase64.length));
  }
  return hash.digest("hex");
}

export async function runFiveStageThreatAnalysis(
  supabase: SupabaseClient,
  input: AnalyzeRequestInput
): Promise<AnalysisPipelineResult> {
  const attachments = input.attachments ?? [];
  const hasAttachments = attachments.length > 0;
  const combinedRawText = [
    input.subject ? `Subject: ${input.subject}` : "",
    input.senderLabel ? `Sender: ${input.senderLabel}` : "",
    input.text ?? "",
    input.qrString ? `QR Payload: ${input.qrString}` : "",
    input.phoneNumber ? `Caller: ${input.phoneNumber}` : "",
  ]
    .filter(Boolean)
    .join("\n")
    .trim();

  const entities = extractEntities(
    combinedRawText,
    input.phoneNumber,
    input.qrString
  );
  const redactedSnippet = redactSensitiveText(
    combinedRawText ||
      (attachments[0]?.fileName
        ? `[Media attachment: ${attachments[0].fileName}]`
        : "Uploaded media submission")
  );

  const primaryUpi = entities.upiLinks[0] ?? null;
  const primaryUpiAmount = primaryUpi
    ? parseUpiAmount(primaryUpi.am, primaryUpi.cu)
    : null;
  const indicators: ThreatIndicators = {
    senderLabel: input.senderLabel?.trim() || undefined,
    urls: entities.urls.length > 0 ? entities.urls : undefined,
    phoneNumber: entities.phoneNumbers[0],
    upiAddress: primaryUpi?.pa,
    upiPayeeName: primaryUpi?.pn,
    upiAmount: primaryUpiAmount
      ? primaryUpiAmount.status === "invalid"
        ? `Invalid (${primaryUpiAmount.rawAmount})`
        : primaryUpiAmount.formatted ?? undefined
      : undefined,
    attachmentName: attachments[0]?.fileName,
  };

  // =========================================================================
  // STAGE 1: Trusted Whitelist & Privacy Pre-Filter Gate
  // =========================================================================
  const whitelistMatch = await checkTrustedWhitelist(
    supabase,
    input.userId,
    input.senderLabel,
    entities,
    hasAttachments
  );

  if (whitelistMatch.matched) {
    return {
      decision: "whitelist_safe",
      savedToDatabase: false,
      threatId: null,
      cached: false,
      riskScore: 0,
      riskLevel: "low",
      source: input.source,
      redactedSnippet,
      title: {
        en: `Trusted Sender (${whitelistMatch.label || whitelistMatch.value})`,
        hi: `भरोसेमंद प्रेषक (${whitelistMatch.label || whitelistMatch.value})`,
        mr: `विश्वासार्ह प्रेषक (${whitelistMatch.label || whitelistMatch.value})`,
      },
      scamCategory: {
        en: "Trusted Whitelist Match",
        hi: "भरोसेमंद सूची मिलान",
        mr: "विश्वासार्ह यादी जुळणी",
      },
      ruleSignals: [
        {
          en: `Matched your Trusted Whitelist (${whitelistMatch.entityType}: ${whitelistMatch.value})`,
          hi: `आपकी भरोसेमंद सूची से मेल खाता है (${whitelistMatch.value})`,
          mr: `तुमच्या विश्वासार्ह यादीशी जुळते (${whitelistMatch.value})`,
        },
      ],
      explanation: {
        en: "Stopped locally at Stage 1 because this sender, number, domain, or UPI ID is in your Trusted Whitelist. Zero AI calls made and nothing stored.",
        hi: "यह प्रेषक आपकी भरोसेमंद सूची में है, इसलिए इसे यहीं सुरक्षित मान लिया गया। कोई AI कॉल नहीं हुआ।",
        mr: "हा प्रेषक तुमच्या विश्वासार्ह यादीत आहे, त्यामुळे कोणताही AI कॉल न करता ही तपासणी सुरक्षित मानली.",
      },
      recommendedActions: [
        {
          en: "No action needed — trusted contact.",
          hi: "किसी कार्रवाई की आवश्यकता नहीं है।",
          mr: "कोणत्याही कार्यवाहीची गरज नाही.",
        },
      ],
      followUpQuestions: {
        en: [
          `Why is ${whitelistMatch.label || whitelistMatch.value} marked trusted?`,
          "When can a trusted sender still need caution (like an .apk attachment)?",
          "How do I manage my Trusted Whitelist entries?",
        ],
        hi: [
          `${whitelistMatch.label || whitelistMatch.value} को भरोसेमंद क्यों माना गया?`,
          "भरोसेमंद नाम से भी किन स्थितियों में सावधानी रखनी चाहिए?",
          "मैं अपनी व्हाइटलिस्ट सूची कैसे बदलूँ?",
        ],
        mr: [
          `${whitelistMatch.label || whitelistMatch.value} विश्वासार्ह का मानले गेले?`,
          "ओळखीच्या नावानेही कधी सावध राहावे?",
          "मी माझी व्हाइटलिस्ट यादी कशी व्यवस्थापित करू?",
        ],
      },
      decodedQrPayload: input.qrString?.trim() || undefined,
      indicators,
      upiDetails: primaryUpi,
      intelSummary: {
        providersChecked: ["trusted_entities"],
        maliciousUrlCount: 0,
        matchedScamNumber: null,
        urlChecks: [],
      },
      aiProvider: "whitelist",
      stages: [
        {
          stage: 1,
          name: "Whitelist & Pre-Filter",
          status: "bypassed",
          detail: `Matched Trusted Whitelist (${whitelistMatch.value}) — stopped locally with 0 AI calls`,
        },
      ],
    };
  }

  const hasRiskyEmailMetadata =
    Boolean(input.attachmentNames?.length) ||
    Boolean(input.replyToLabel?.trim()) ||
    Boolean(input.emailAuthHeader?.match(/\b(spf|dkim|dmarc)=(fail|softfail|permerror)/i));

  const preFilter = evaluateLocalPreFilter({
    source: input.source,
    text: combinedRawText,
    entities,
    hasAttachments: hasAttachments || hasRiskyEmailMetadata,
    hasQrString: Boolean(input.qrString?.trim()),
  });

  if (preFilter.skipAi) {
    return {
      decision: "local_benign_skipped_ai",
      savedToDatabase: false,
      threatId: null,
      cached: false,
      riskScore: 4,
      riskLevel: "low",
      source: input.source,
      redactedSnippet,
      title: {
        en: "Private / Benign Message Verified Locally",
        hi: "निजी / सामान्य संदेश — कोई खतरा नहीं",
        mr: "खाजगी / सामान्य संदेश — कोणताही धोका नाही",
      },
      scamCategory: {
        en: "Safe Personal Message",
        hi: "सुरक्षित निजी संदेश",
        mr: "सुरक्षित खाजगी संदेश",
      },
      ruleSignals: [
        {
          en: preFilter.reason,
          hi: "कोई संदिग्ध लिंक, अज्ञात कॉल नंबर या डर दिखाने वाले शब्द नहीं मिले",
          mr: "कोणतीही संशयास्पद लिंक, अनोळखी नंबर किंवा भीती दाखवणारे शब्द नाहीत",
        },
      ],
      explanation: {
        en: "Stage 1 Privacy Pre-Filter cleared this locally without sending private text to Gemini AI or saving it to the database.",
        hi: "प्राइवेसी प्री-फ़िल्टर ने इसे फोन/सर्वर पर ही सुरक्षित पाया — निजी संदेश AI या डेटाबेस में नहीं भेजा गया।",
        mr: "प्रायव्हसी प्री-फिल्टरने हा संदेश स्थानिक पातळीवरच सुरक्षित ठरवला — खाजगी मजकूर AI किंवा डेटाबेसकडे पाठवला नाही.",
      },
      recommendedActions: [
        {
          en: "Safe to ignore — ordinary message.",
          hi: "सुरक्षित सामान्य संदेश।",
          mr: "सुरक्षित सामान्य संदेश.",
        },
      ],
      followUpQuestions: {
        en: [
          "Why did Dekh-Rekh clear this locally without saving it?",
          "What warning signs trigger a full AI scam scan?",
          "Can I still force an AI scan if this feels unusual?",
        ],
        hi: [
          "Dekh-Rekh ने इसे बिना सहेजे स्थानीय रूप से सुरक्षित क्यों माना?",
          "कौन-से संकेत मिलने पर पूरी AI जांच चलती है?",
          "अगर फिर भी संदेह हो तो AI जांच कैसे चलाऊँ?",
        ],
        mr: [
          "Dekh-Rekh ने हा संदेश जतन न करता स्थानिक पातळीवर का तपासला?",
          "कोणत्या लक्षणांवर संपूर्ण AI तपासणी होते?",
          "अजूनही शंका असल्यास सखोल तपासणी कशी करू?",
        ],
      },
      decodedQrPayload: input.qrString?.trim() || undefined,
      indicators,
      upiDetails: primaryUpi,
      intelSummary: {
        providersChecked: ["local_prefilter"],
        maliciousUrlCount: 0,
        matchedScamNumber: null,
        urlChecks: [],
      },
      aiProvider: "local-prefilter",
      stages: [
        {
          stage: 1,
          name: "Whitelist & Pre-Filter",
          status: "skipped",
          detail: `${preFilter.reason} (0 AI calls, nothing stored)`,
        },
      ],
    };
  }

  // =========================================================================
  // STAGE 2: Deterministic Rules & UPI Parser
  // =========================================================================
  const rules = runDeterministicRules({
    text: combinedRawText,
    senderLabel: input.senderLabel,
    replyToLabel: input.replyToLabel,
    emailAuthHeader: input.emailAuthHeader,
    attachmentNames: input.attachmentNames,
    subject: input.subject,
    entities,
  });

  const stageTraces: StageTraceItem[] = [
    {
      stage: 1,
      name: "Whitelist & Pre-Filter",
      status: "passed",
      detail: whitelistMatch.overriddenForHighRiskPayload
        ? "Whitelist overridden due to APK / remote-access / media payload"
        : preFilter.reason,
    },
    {
      stage: 2,
      name: "Extractors, Rules & UPI Parser",
      status: rules.hits.length > 0 ? "flagged" : "passed",
      detail: `${entities.urls.length} URLs, ${entities.phoneNumbers.length} phones, ${entities.upiLinks.length} UPI links, ${rules.hits.length} rule hits (score ${rules.ruleScore})`,
    },
  ];

  // =========================================================================
  // STAGE 3 & 4 (With Quota-Safe In-Memory Deduplication Cache)
  // =========================================================================
  const cacheKey = buildCacheKey(input);
  let intel: ThreatIntelResult;
  let ai: Stage4Verdict;
  let cached = false;

  pruneCache();
  const cachedEntry = !input.bypassCache ? analysisCache.get(cacheKey) : undefined;

  if (cachedEntry && cachedEntry.expiresAt > Date.now()) {
    intel = cachedEntry.intel;
    ai = cachedEntry.ai;
    cached = true;
  } else {
    intel = await runThreatIntelStage(supabase, entities, {
      source: input.source,
      explicitPhone: input.phoneNumber,
      senderLabel: input.senderLabel,
      emailAuthHeader: input.emailAuthHeader,
      allowExternalEmailIntel: input.allowExternalEmailIntel,
    });
    const barePhoneForAi = isBareUnknownMobileCheck({
      source: input.source,
      text: input.text,
      explicitBarePhoneCheck: input.barePhoneCheck,
      hasAttachments,
      entities,
      rules,
      intel,
    });

    ai = await runGeminiMultimodalStage({
      source: input.source,
      text: combinedRawText,
      senderLabel: input.senderLabel,
      emailAuthHeader: input.emailAuthHeader,
      subject: input.subject,
      attachments,
      entities,
      rules,
      intel,
      bareUnknownPhone: barePhoneForAi,
    });
    analysisCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      intel,
      ai,
    });
  }

  // If Gemini visually decoded a UPI URI from a rotated/cropped QR photo, fill UPI fields
  let resolvedUpi = primaryUpi;
  if (!resolvedUpi && ai.decodedQrPayload) {
    const aiUpi = parseUpiLinks(ai.decodedQrPayload)[0];
    if (aiUpi) {
      resolvedUpi = aiUpi;
      indicators.upiAddress = aiUpi.pa;
      indicators.upiPayeeName = aiUpi.pn;
      indicators.upiAmount = aiUpi.am
        ? `${aiUpi.cu ?? "INR"} ${aiUpi.am}`
        : undefined;
    }
  }

  // Push unrolled final URLs cleanly into indicators so the family sees where a bit.ly led
  const unrolledFinalUrls = intel.urlChecks
    .filter((u) => u.unrolled && u.finalUrl !== u.originalUrl)
    .map((u) => u.finalUrl);
  if (unrolledFinalUrls.length > 0) {
    indicators.urls = Array.from(
      new Set([...(indicators.urls ?? []), ...unrolledFinalUrls])
    );
  }

  const maliciousUrlCount = intel.urlChecks.filter((u) => u.isMalicious).length;
  stageTraces.push({
    stage: 3,
    name: "External Threat Intel",
    status: intel.hardFloor > 0 || maliciousUrlCount > 0 ? "flagged" : "passed",
    detail: `Checked ${intel.providersChecked.join(", ")} (${maliciousUrlCount} malicious URLs${
      intel.scamNumberMatch
        ? `, matched scam caller ${intel.scamNumberMatch.phoneNumber}`
        : ""
    })`,
  });

  stageTraces.push({
    stage: 4,
    name: "AI Multimodal Verifier",
    status: ai.verdict === "scam" || ai.verdict === "suspicious" ? "flagged" : "passed",
    detail: `${ai.provider}${cached ? " (cached)" : ""} scored ${ai.aiScore}/100 (${ai.verdict})`,
  });

  // =========================================================================
  // STAGE 5: Score Fusion, Vault Upload & Timeline Persistence
  // =========================================================================
  const bareUnknownPhone = isBareUnknownMobileCheck({
    source: input.source,
    text: input.text,
    explicitBarePhoneCheck: input.barePhoneCheck,
    hasAttachments,
    entities,
    rules,
    intel,
  });

  const fused = fuseRiskSignals({ rules, intel, ai, bareUnknownPhone });
  const finalScore = fused.finalScore;
  const riskLevel = scoreToRiskLevel(finalScore);

  const unknownContent = bareUnknownPhone
    ? buildUnknownCallerContent(entities.phoneNumbers[0])
    : null;

  const effectiveTitle = unknownContent ? unknownContent.title : ai.title;
  const effectiveCategory = unknownContent
    ? unknownContent.scamCategory
    : ai.scamCategory;
  const effectiveExplanation = unknownContent
    ? unknownContent.explanation
    : ai.explanation;
  const effectiveSignals = unknownContent
    ? unknownContent.ruleSignals
    : fused.mergedSignals;
  const effectiveActions = unknownContent
    ? unknownContent.recommendedActions
    : ai.recommendedActions;
  const effectiveFollowUps = unknownContent
    ? unknownContent.followUpQuestions
    : ai.followUpQuestions;

  const isFlaggedForFamily = bareUnknownPhone
    ? false
    : finalScore >= 20 ||
      rules.hardFloor > 0 ||
      intel.hardFloor > 0 ||
      ai.verdict === "suspicious" ||
      ai.verdict === "scam";

  // Save ALL flagged threats (shared per family consent) AND all safe/unknown uploaded files or explicit QR/share scans (private only!)
  const shouldPersistTimeline =
    isFlaggedForFamily ||
    hasAttachments ||
    Boolean(input.qrString?.trim()) ||
    Boolean(input.saveSafeScan);

  const isPrivateRecord = !isFlaggedForFamily;

  const aiContextSummary = unknownContent
    ? unknownContent.aiContextSummary
    : (
        ai.contentSummary ||
        ai.explanation.en ||
        redactedSnippet ||
        ai.title.en
      ).slice(0, 600);

  const persistedSnippet =
    combinedRawText || !hasAttachments
      ? redactedSnippet || "Security scan event"
      : redactSensitiveText(
          `${aiContextSummary}${
            attachments[0]?.fileName
              ? ` [File: ${attachments[0].fileName}]`
              : ""
          }`
        ).slice(0, 600);

  let threatId: string | null = null;
  let savedToDatabase = false;
  let vaultAttachments = hasAttachments
    ? await uploadAttachmentsToVault(input.userId, attachments)
    : [];

  if (shouldPersistTimeline) {
    const richPayload = {
      user_id: input.userId,
      source: input.source,
      title_i18n: effectiveTitle,
      flagged_snippet: persistedSnippet || "Flagged media or threat event",
      risk_score: finalScore,
      risk_level: riskLevel,
      scam_category_i18n: effectiveCategory,
      rule_signals_i18n: effectiveSignals,
      explanation_i18n: effectiveExplanation,
      recommended_actions_i18n: effectiveActions,
      indicators,
      is_private: isPrivateRecord,
      attachments: vaultAttachments,
      ai_context_summary: aiContextSummary,
      status: isFlaggedForFamily || bareUnknownPhone ? "open" : "marked_safe",
    };

    let { data: savedRow, error: saveErr } = await supabase
      .from("threat_events")
      .insert(richPayload)
      .select("id")
      .single();

    // Graceful fallback if SQL migration 007 hasn't been executed yet (avoid storing private safe scans without is_private RLS protection!)
    if (
      saveErr &&
      (saveErr.code === "42703" ||
        saveErr.message.includes("attachments") ||
        saveErr.message.includes("is_private"))
    ) {
      if (isFlaggedForFamily) {
        const legacyPayload = {
          user_id: input.userId,
          source: input.source,
          title_i18n: ai.title,
          flagged_snippet: persistedSnippet || "Flagged media or threat event",
          risk_score: finalScore,
          risk_level: riskLevel,
          scam_category_i18n: ai.scamCategory,
          rule_signals_i18n: fused.mergedSignals,
          explanation_i18n: ai.explanation,
          recommended_actions_i18n: ai.recommendedActions,
          indicators,
          status: "open",
        };
        const legacyRes = await supabase
          .from("threat_events")
          .insert(legacyPayload)
          .select("id")
          .single();
        savedRow = legacyRes.data;
        saveErr = legacyRes.error;
      }
    }

    if (!saveErr && savedRow?.id) {
      threatId = savedRow.id;
      savedToDatabase = true;

      if (
        isFlaggedForFamily &&
        savedRow.id !== "verified-dryrun-id" &&
        !input.suppressPush
      ) {
        await dispatchThreatPushNotifications({
          ownerUserId: input.userId,
          threatId: savedRow.id,
          riskLevel,
          riskScore: finalScore,
          titleI18n: ai.title,
          explanationI18n: ai.explanation,
        }).catch(() => {});
      }
    }
  }

  if (vaultAttachments.length > 0) {
    const signedRows = await attachSignedVaultUrls([
      { attachments: vaultAttachments },
    ]);
    vaultAttachments = signedRows[0]?.attachments ?? vaultAttachments;
  }

  stageTraces.push({
    stage: 5,
    name: "Score Fusion & Vault Save",
    status: isFlaggedForFamily ? "flagged" : "passed",
    detail: isFlaggedForFamily
      ? `Fused ${finalScore}/100 (${riskLevel}) -> saved to Family Timeline`
      : bareUnknownPhone
        ? savedToDatabase
          ? `Unknown caller (insufficient evidence) -> saved privately, no family alert`
          : `Unknown caller (insufficient evidence) -> kept local, no family alert`
        : savedToDatabase
          ? `Fused ${finalScore}/100 (safe) -> saved privately to your Vault Timeline`
          : `Fused ${finalScore}/100 (safe) -> cleared locally`,
  });

  return {
    decision: isFlaggedForFamily
      ? "flagged_threat"
      : bareUnknownPhone
        ? "analyzed_unknown"
        : "analyzed_safe",
    savedToDatabase,
    threatId,
    isPrivate: isPrivateRecord,
    isUnknownCaller: bareUnknownPhone,
    cached,
    riskScore: finalScore,
    riskLevel,
    source: input.source,
    redactedSnippet: persistedSnippet,
    aiContextSummary,
    vaultAttachments,
    title: effectiveTitle,
    scamCategory: effectiveCategory,
    ruleSignals: effectiveSignals,
    explanation: effectiveExplanation,
    recommendedActions: effectiveActions,
    followUpQuestions: effectiveFollowUps,
    decodedQrPayload:
      resolvedUpi?.raw ??
      ai.decodedQrPayload ??
      (input.qrString?.trim() || undefined),
    indicators,
    upiDetails: resolvedUpi,
    intelSummary: {
      providersChecked: intel.providersChecked,
      maliciousUrlCount,
      matchedScamNumber: intel.scamNumberMatch?.phoneNumber ?? null,
      urlChecks: intel.urlChecks,
      phoneIntel: intel.phoneIntel ?? null,
      emailDomainIntel: intel.emailDomainIntel ?? null,
    },
    aiProvider: ai.provider,
    stages: stageTraces,
  };
}
