"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  Database,
  ExternalLink,
  Headset,
  HelpCircle,
  Lock,
  Phone,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { RiskBadge } from "@/components/RiskBadge";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { VaultMediaList } from "@/components/VaultMediaList";
import { pickText } from "@/data/translations";
import {
  getFamilySharingState,
  hasActiveFamilyRecipients,
  SAVED_ONLY_NO_FAMILY_BTN,
  SAVED_ONLY_PAUSED_BTN,
  SAVED_SHARING_PAUSED_BADGE,
  SAVED_WITHOUT_FAMILY_BADGE,
  SHARED_WITH_FAMILY_BADGE,
} from "@/lib/familySharing";
import type { AnalysisPipelineResult } from "@/lib/threat-engine/types";
import { isUnknownCallerRecord } from "@/lib/unknownCaller";
import { parseUpiAmount } from "@/lib/upiPreview";

const RESULT_LABELS = {
  cached: { en: "Cached", hi: "कैश्ड", mr: "कॅश केलेले" },
  vaultStored: {
    en: "Stored In Your Supabase Vault Timeline",
    hi: "आपके Supabase वॉल्ट टाइमलाइन में सहेजा गया",
    mr: "तुमच्या Supabase वॉल्ट टाइमलाइनमध्ये जतन केले",
  },
  upiWarningPrefix: {
    en: "⚠️ Entering your UPI PIN for this QR DEDUCTS ",
    hi: "⚠️ इस QR पर UPI PIN डालने से ",
    mr: "⚠️ या QR साठी UPI PIN टाकल्यास ",
  },
  upiWarningSuffix: {
    en: " — scanning a QR alone does NOT send money!",
    hi: " कट जाएंगे — केवल QR स्कैन करने से पैसे नहीं कटते!",
    mr: " खात्यातून कटतील — फक्त QR स्कॅन केल्याने पैसे कटत नाहीत!",
  },
  upiInvalidWarning: {
    en: "⚠️ Invalid or malformed UPI amount detected ({raw}). Cannot confirm the exact debit — do NOT approve this payment!",
    hi: "⚠️ गलत या अमान्य UPI राशि ({raw}) मिली। सही कटौती राशि की पुष्टि नहीं हो सकती — यह भुगतान मंज़ूर न करें!",
    mr: "⚠️ चुकीची किंवा अवैध UPI रक्कम ({raw}) आढळली. नेमकी रक्कम निश्चित करता येत नाही — हे पेमेंट मंजूर करू नका!",
  },
  upiInvalidAmountValue: {
    en: "Invalid ({raw})",
    hi: "अमान्य ({raw})",
    mr: "अवैध ({raw})",
  },
  payeeName: { en: "Payee Name (pn)", hi: "पाने वाले का नाम (pn)", mr: "पैसे घेणाऱ्याचे नाव (pn)" },
  upiId: { en: "UPI ID (pa)", hi: "UPI आईडी (pa)", mr: "UPI आयडी (pa)" },
  lockedAmount: { en: "Locked Amount (am)", hi: "तय राशि (am)", mr: "निश्चित रक्कम (am)" },
  openAmount: { en: "None (Open Amount)", hi: "कोई तय राशि नहीं", mr: "रक्कम निश्चित नाही" },
  noteCode: { en: "Note / Code (tn/mc)", hi: "विवरण / कोड (tn/mc)", mr: "नोंद / कोड (tn/mc)" },
  detectedSignals: { en: "Detected Signals", hi: "पहचाने गए खतरे के संकेत", mr: "आढळलेले धोक्याचे संकेत" },
  whatToDoNext: { en: "What To Do Next", hi: "आगे क्या करें", mr: "पुढे काय करावे" },
  urlChecksHeading: {
    en: "URL & Threat Intelligence Checks",
    hi: "लिंक व सुरक्षा डेटाबेस जांच",
    mr: "लिंक व सुरक्षा डेटाबेस तपासणी",
  },
  noUrlHit: { en: "No URL feed hit", hi: "डेटाबेस में हिट नहीं", mr: "फीडमध्ये नोंद नाही" },
  callerCheckHeading: {
    en: "Caller Telecom & VoIP Check",
    hi: "कॉलर टेलीकॉम व VoIP जांच",
    mr: "कॉलर टेलिकॉम व VoIP तपासणी",
  },
  cachedIntel: { en: "Cached Intel (0 Quota)", hi: "कैश्ड जानकारी", mr: "कॅश केलेली माहिती" },
  lineType: { en: "Line Type", hi: "कॉल लाइन प्रकार", mr: "लाइन प्रकार" },
  carrier: { en: "Carrier", hi: "नेटवर्क ऑपरेटर", mr: "नेटवर्क कंपनी" },
  region: { en: "Region", hi: "क्षेत्र", mr: "प्रदेश" },
  riskRating: { en: "Risk Rating", hi: "जोखिम स्तर", mr: "धोका पातळी" },
  unknownVal: { en: "Unknown", hi: "अज्ञात", mr: "अज्ञात" },
  normalVal: { en: "Normal", hi: "सामान्य", mr: "सामान्य" },
  emailAuthHeading: {
    en: "Sender Domain Authentication Check",
    hi: "ईमेल प्रेषक डोमेन जांच",
    mr: "ईमेल पाठवणाऱ्या डोमेनची तपासणी",
  },
  cachedDomain: { en: "Cached Domain (0 Quota)", hi: "कैश्ड डोमेन", mr: "कॅश डोमेन" },
  senderDomain: { en: "Sender Domain", hi: "प्रेषक डोमेन", mr: "पाठवणारे डोमेन" },
  mailServerMx: { en: "Mail Server (MX)", hi: "मेल सर्वर (MX)", mr: "मेल सर्व्हर (MX)" },
  validMx: { en: "Valid MX Record", hi: "वैध MX रिकॉर्ड", mr: "वैध MX नोंद" },
  noValidMx: { en: "No Valid MX Record", hi: "वैध MX रिकॉर्ड नहीं", mr: "वैध MX नोंद नाही" },
  domainType: { en: "Domain Type", hi: "डोमेन प्रकार", mr: "डोमेन प्रकार" },
  burnerDomain: { en: "Disposable Burner Domain ⚠️", hi: "अस्थायी नकली डोमेन ⚠️", mr: "तात्पुरते बनावट डोमेन ⚠️" },
  publicWebmail: { en: "Public Webmail", hi: "साधारण पब्लिक ईमेल", mr: "सार्वजनिक ईमेल" },
  customOrgDomain: { en: "Custom / Org Domain", hi: "संस्था का डोमेन", mr: "संस्थेचे डोमेन" },
  sharing: { en: "Sharing...", hi: "साझा हो रहा है...", mr: "शेअर होत आहे..." },
  sharedFamily: { en: "Shared With Family", hi: "परिवार को भेजा गया", mr: "कुटुंबाला पाठवले" },
  dial1930: { en: "Dial 1930 Helpline", hi: "1930 हेल्पलाइन कॉल करें", mr: "१९३० हेल्पलाइनवर कॉल करा" },
  copyVerdict: { en: "Copy Verdict Summary", hi: "सुरक्षा सारांश कॉपी करें", mr: "निष्कर्ष सारांश कॉपी करा" },
  copiedVerdict: { en: "Copied Safe Summary", hi: "सारांश कॉपी हो गया", mr: "सारांश कॉपी झाला" },
  pipelineAudit: { en: "Pipeline Audit", hi: "जांच चरण विवरण", mr: "तपासणी टप्पे" },
  stagesUnit: { en: "Stages", hi: "चरण", mr: "टप्पे" },
  engineExec: { en: "Engine Execution", hi: "इंजन निष्पादन", mr: "इंजिन तपासणी" },
} as const;

export function AnalysisResultCard({
  result,
}: {
  result: AnalysisPipelineResult;
}) {
  const {
    language,
    members,
    openThreatDrawer,
    openHelpline,
    shareThreatWithFamily,
  } = useUnityVault();

  const [sharing, setSharing] = useState(false);
  const [sharedThreatId, setSharedThreatId] = useState<string | null>(
    result.threatId
  );
  const [explicitlyShared, setExplicitlyShared] = useState(false);
  const [showStages, setShowStages] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const isFlagged = result.decision === "flagged_threat";
  const isUnknown = isUnknownCallerRecord(result);
  const hasFamilyRecipient = hasActiveFamilyRecipients(members);
  const sharingState = getFamilySharingState(members);
  const isHighOrCritical = isFlagged && result.riskScore >= 65;
  const isLocalSkip =
    result.decision === "local_benign_skipped_ai" ||
    result.decision === "whitelist_safe";

  const effectiveThreatId = sharedThreatId ?? result.threatId;
  const dynamicQuestions = result.followUpQuestions?.[language] ?? [];

  const borderStyle = isUnknown
    ? "border-slate-300 bg-slate-50/75"
    : isFlagged
      ? isHighOrCritical
        ? "border-red-300 bg-red-50/55"
        : "border-saffron-brand bg-saffron-tint/40"
      : "border-emerald-300 bg-emerald-50/55";

  const decisionBadge = isUnknown
    ? explicitlyShared
      ? hasFamilyRecipient
        ? SHARED_WITH_FAMILY_BADGE
        : sharingState === "sharing_paused"
          ? SAVED_SHARING_PAUSED_BADGE
          : SAVED_WITHOUT_FAMILY_BADGE
      : {
          en: "Unknown Caller • Kept Private (No Family Alert)",
          hi: "अज्ञात कॉलर • निजी रखा गया (परिवार को अलर्ट नहीं)",
          mr: "अनोळखी कॉलर • खाजगी ठेवले (कुटुंबाला अलर्ट नाही)",
        }
    : result.decision === "whitelist_safe"
      ? {
          en: "Trusted Whitelist • Kept Private",
          hi: "भरोसेमंद सूची • निजी व सुरक्षित",
          mr: "विश्वासार्ह यादी • खाजगी व सुरक्षित",
        }
      : result.decision === "local_benign_skipped_ai"
        ? {
            en: "Cleared Locally • Not Stored",
            hi: "स्थानीय जांच सुरक्षित • डेटाबेस में नहीं",
            mr: "स्थानिक तपासणी सुरक्षित • जतन केले नाही",
          }
        : result.savedToDatabase || explicitlyShared
          ? result.isPrivate && !explicitlyShared
            ? {
                en: "Saved Privately in Your Vault Timeline",
                hi: "आपके निजी वॉल्ट टाइमलाइन में सुरक्षित सहेजा गया",
                mr: "तुमच्या खाजगी वॉल्ट टाइमलाइनमध्ये जतन केले",
              }
            : hasFamilyRecipient
              ? SHARED_WITH_FAMILY_BADGE
              : sharingState === "sharing_paused"
                ? SAVED_SHARING_PAUSED_BADGE
                : SAVED_WITHOUT_FAMILY_BADGE
          : {
              en: "Analyzed Low Risk • Not Saved",
              hi: "कम जोखिम • निजी रखा गया",
              mr: "कमी धोका • खाजगी ठेवले",
            };

  const openBotWithResult = (
    initialQuestion?: string,
    preferredMode: "call" | "chat" = isFlagged ? "call" : "chat"
  ) => {
    openHelpline({
      threatId: effectiveThreatId,
      portalSource: result.source,
      threatTitle: pickText(result.title, language),
      threatSnippet: result.redactedSnippet,
      isUnknownCaller: isUnknown,
      initialQuestion,
      preferredMode,
      localizedFollowUps: result.followUpQuestions,
    });
  };

  const handleCopySafeSummary = async () => {
    const safeTitle = pickText(result.title, language);
    const safeExplanation = pickText(result.explanation, language).replace(
      /https?:\/\/[^\s)]+/gi,
      "[blocked-link]"
    );
    const signalsText = result.ruleSignals
      .slice(0, 3)
      .map((s) => `- ${pickText(s, language).replace(/https?:\/\/[^\s)]+/gi, "[blocked-link]")}`)
      .join("\n");
    const stepsText = result.recommendedActions
      .slice(0, 3)
      .map((a) => `- ${pickText(a, language)}`)
      .join("\n");

    const summary = [
      `Dekh-Rekh Safety Check: ${safeTitle}`,
      isUnknown
        ? "Status: UNKNOWN (Insufficient Evidence)"
        : `Risk Score: ${result.riskScore}/100 (${result.riskLevel.toUpperCase()})`,
      "",
      safeExplanation,
      signalsText ? `\n${pickText(RESULT_LABELS.detectedSignals, language)}:\n${signalsText}` : "",
      stepsText ? `\n${pickText(RESULT_LABELS.whatToDoNext, language)}:\n${stepsText}` : "",
      "\n(Never share OTP/UPI PIN. Emergency Cyber Helpline: 1930)",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(summary);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <section className={`space-y-4 rounded-3xl border-2 p-6 ${borderStyle}`}>
      {/* Header Summary */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <RiskBadge
            level={result.riskLevel}
            score={result.riskScore}
            unknown={isUnknown}
            verified={result.decision === "whitelist_safe"}
          />
          <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-xs font-bold text-indigo-brand shadow-2xs">
            {isUnknown ? (
              <Lock className="h-3 w-3 text-slate-600" />
            ) : isLocalSkip ? (
              <Lock className="h-3 w-3 text-emerald-700" />
            ) : (
              <Cpu className="h-3 w-3 text-saffron-brand" />
            )}
            <span>{pickText(decisionBadge, language)}</span>
          </span>
          {result.cached && (
            <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
              {pickText(RESULT_LABELS.cached, language)}
            </span>
          )}
        </div>
        <h3 className="flex items-center gap-2 text-lg font-extrabold text-ink sm:text-xl">
          {isUnknown ? (
            <HelpCircle className="h-5 w-5 shrink-0 text-slate-600" />
          ) : isFlagged ? (
            <ShieldAlert className="h-5 w-5 shrink-0 text-red-600" />
          ) : (
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-700" />
          )}
          <span>{pickText(result.title, language)}</span>
        </h3>
      </div>

      {/* Plain-Language Verdict Explanation */}
      <p className="rounded-2xl bg-surface/95 p-4 text-sm leading-relaxed text-ink shadow-2xs">
        {pickText(result.explanation, language)}
      </p>

      {result.vaultAttachments && result.vaultAttachments.length > 0 && (
        <div className="space-y-1.5 rounded-2xl border border-amber-200 bg-white p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-brand">
            {pickText(RESULT_LABELS.vaultStored, language)}
          </div>
          <VaultMediaList attachments={result.vaultAttachments} />
        </div>
      )}

      {/* UPI Anatomy Card when UPI payload present */}
      {result.upiDetails &&
        (() => {
          const parsedAmount = parseUpiAmount(
            result.upiDetails.am,
            result.upiDetails.cu
          );
          return (
            <div className="space-y-2 rounded-2xl border border-border-warm bg-surface p-4 text-xs">
              {parsedAmount.status === "positive" && parsedAmount.formatted && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 font-bold text-red-900">
                  {pickText(RESULT_LABELS.upiWarningPrefix, language)}
                  {parsedAmount.formatted}
                  {pickText(RESULT_LABELS.upiWarningSuffix, language)}
                </div>
              )}
              {parsedAmount.status === "invalid" && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 font-bold text-amber-950">
                  {pickText(RESULT_LABELS.upiInvalidWarning, language).replace(
                    "{raw}",
                    parsedAmount.rawAmount ?? ""
                  )}
                </div>
              )}
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <span className="font-semibold text-ink-muted">
                    {pickText(RESULT_LABELS.payeeName, language)}
                  </span>
                  <div className="mt-0.5 truncate font-bold text-ink">
                    {result.upiDetails.pn || "—"}
                  </div>
                </div>
                <div>
                  <span className="font-semibold text-ink-muted">
                    {pickText(RESULT_LABELS.upiId, language)}
                  </span>
                  <div className="mt-0.5 truncate font-mono font-bold text-ink">
                    {result.upiDetails.pa || "—"}
                  </div>
                </div>
                <div>
                  <span className="font-semibold text-ink-muted">
                    {pickText(RESULT_LABELS.lockedAmount, language)}
                  </span>
                  <div
                    className={`mt-0.5 font-mono font-extrabold ${
                      parsedAmount.status === "positive"
                        ? "text-red-700"
                        : parsedAmount.status === "invalid"
                          ? "text-amber-800"
                          : "text-emerald-700"
                    }`}
                  >
                    {parsedAmount.status === "invalid"
                      ? pickText(
                          RESULT_LABELS.upiInvalidAmountValue,
                          language
                        ).replace("{raw}", parsedAmount.rawAmount ?? "")
                      : parsedAmount.formatted ??
                        pickText(RESULT_LABELS.openAmount, language)}
                  </div>
                </div>
                <div>
                  <span className="font-semibold text-ink-muted">
                    {pickText(RESULT_LABELS.noteCode, language)}
                  </span>
                  <div className="mt-0.5 truncate text-ink">
                    {[result.upiDetails.tn, result.upiDetails.mc]
                      .filter(Boolean)
                      .join(" • ") || "—"}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Key Evidence Signals & Recommended Steps */}
      <div className="grid gap-3 sm:grid-cols-2">
        {result.ruleSignals.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-border-warm bg-surface/90 p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
              {pickText(RESULT_LABELS.detectedSignals, language)}
            </div>
            <ul className="space-y-1.5 text-xs text-ink">
              {result.ruleSignals.map((r, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-saffron-brand" />
                  <span>{pickText(r, language)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {result.recommendedActions.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-border-warm bg-surface/90 p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
              {pickText(RESULT_LABELS.whatToDoNext, language)}
            </div>
            <ul className="space-y-1.5 text-xs text-ink">
              {result.recommendedActions.map((act, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  <span>{pickText(act, language)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {result.intelSummary.urlChecks.length > 0 && (
        <div className="space-y-1.5 rounded-2xl border border-border-warm bg-surface p-3.5 text-xs">
          <div className="font-bold uppercase tracking-wide text-ink-secondary">
            {pickText(RESULT_LABELS.urlChecksHeading, language)}
          </div>
          {result.intelSummary.urlChecks.map((u, idx) => (
            <div
              key={idx}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-canvas px-3 py-2"
            >
              <span className="inline-flex items-center gap-1 break-all font-mono text-ink">
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-indigo-brand" />
                {u.finalUrl}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 font-bold ${
                  u.isMalicious
                    ? "bg-red-100 text-red-800"
                    : "bg-emerald-100 text-emerald-800"
                }`}
              >
                {u.isMalicious
                  ? u.safeBrowsingHit ||
                    u.webRiskHit ||
                    u.urlhausHit ||
                    `VT: ${u.virusTotalMalicious} hits`
                  : pickText(RESULT_LABELS.noUrlHit, language)}
              </span>
            </div>
          ))}
        </div>
      )}

      {result.intelSummary.phoneIntel && (
        <div className="space-y-2 rounded-2xl border border-border-warm bg-surface p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold uppercase tracking-wide text-ink-secondary">
              {pickText(RESULT_LABELS.callerCheckHeading, language)}
            </span>
            <span className="rounded-full bg-indigo-tint px-2.5 py-0.5 text-[11px] font-bold text-indigo-brand">
              {result.intelSummary.phoneIntel.fromCache
                ? pickText(RESULT_LABELS.cachedIntel, language)
                : result.intelSummary.phoneIntel.provider}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-4">
            <div className="rounded-xl bg-canvas p-2.5">
              <div className="text-ink-muted">
                {pickText(RESULT_LABELS.lineType, language)}
              </div>
              <div className="mt-0.5 font-bold uppercase text-ink">
                {result.intelSummary.phoneIntel.lineType ||
                  pickText(RESULT_LABELS.unknownVal, language)}
              </div>
            </div>
            <div className="rounded-xl bg-canvas p-2.5">
              <div className="text-ink-muted">
                {pickText(RESULT_LABELS.carrier, language)}
              </div>
              <div className="mt-0.5 truncate font-bold text-ink">
                {result.intelSummary.phoneIntel.carrier || "—"}
              </div>
            </div>
            <div className="rounded-xl bg-canvas p-2.5">
              <div className="text-ink-muted">
                {pickText(RESULT_LABELS.region, language)}
              </div>
              <div className="mt-0.5 truncate font-bold text-ink">
                {result.intelSummary.phoneIntel.location || "—"}
              </div>
            </div>
            <div className="rounded-xl bg-canvas p-2.5">
              <div className="text-ink-muted">
                {pickText(RESULT_LABELS.riskRating, language)}
              </div>
              <div className="mt-0.5 font-bold uppercase text-ink">
                {result.intelSummary.phoneIntel.riskLevel ||
                  pickText(RESULT_LABELS.normalVal, language)}
              </div>
            </div>
          </div>
        </div>
      )}

      {result.intelSummary.emailDomainIntel && (
        <div className="space-y-2 rounded-2xl border border-border-warm bg-surface p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold uppercase tracking-wide text-ink-secondary">
              {pickText(RESULT_LABELS.emailAuthHeading, language)}
            </span>
            <span className="rounded-full bg-indigo-tint px-2.5 py-0.5 text-[11px] font-bold text-indigo-brand">
              {result.intelSummary.emailDomainIntel.fromCache
                ? pickText(RESULT_LABELS.cachedDomain, language)
                : result.intelSummary.emailDomainIntel.provider}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-xl bg-canvas p-2.5">
              <div className="text-ink-muted">
                {pickText(RESULT_LABELS.senderDomain, language)}
              </div>
              <div className="mt-0.5 truncate font-mono font-bold text-ink">
                @{result.intelSummary.emailDomainIntel.domain}
              </div>
            </div>
            <div className="rounded-xl bg-canvas p-2.5">
              <div className="text-ink-muted">
                {pickText(RESULT_LABELS.mailServerMx, language)}
              </div>
              <div
                className={`mt-0.5 font-bold ${
                  result.intelSummary.emailDomainIntel.hasMxRecords
                    ? "text-emerald-700"
                    : "text-red-700"
                }`}
              >
                {result.intelSummary.emailDomainIntel.hasMxRecords
                  ? pickText(RESULT_LABELS.validMx, language)
                  : pickText(RESULT_LABELS.noValidMx, language)}
              </div>
            </div>
            <div className="rounded-xl bg-canvas p-2.5">
              <div className="text-ink-muted">
                {pickText(RESULT_LABELS.domainType, language)}
              </div>
              <div className="mt-0.5 font-bold text-ink">
                {result.intelSummary.emailDomainIntel.isDisposable
                  ? pickText(RESULT_LABELS.burnerDomain, language)
                  : result.intelSummary.emailDomainIntel.isFreeEmail
                    ? pickText(RESULT_LABELS.publicWebmail, language)
                    : pickText(RESULT_LABELS.customOrgDomain, language)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dynamic Situational Follow-Up Questions */}
      {dynamicQuestions.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-border-warm bg-surface/95 p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-brand">
            <Sparkles className="h-3.5 w-3.5 text-saffron-brand" />
            <span>
              {language === "hi"
                ? "इस परिणाम के बारे में सुरक्षा बॉट से पूछें"
                : language === "mr"
                  ? "या निकालाबद्दल सुरक्षा बॉटला विचारा"
                  : "Follow Up With Safety Bot (Tailored To This Scan)"}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {dynamicQuestions.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => openBotWithResult(q)}
                className="rounded-xl border border-border-warm bg-canvas px-3 py-2 text-left text-xs font-semibold text-ink transition-colors hover:border-indigo-brand/40 hover:bg-indigo-tint/45"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Dedicated Next-Step Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-black/10 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openBotWithResult(undefined, "call")}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-saffron-brand px-4 py-2 text-xs font-extrabold text-white shadow-2xs hover:bg-saffron-bright hover:text-indigo-brand"
          >
            <Headset className="h-4 w-4" />
            <span>
              {language === "hi"
                ? "सुरक्षा बॉट से बात करें"
                : language === "mr"
                  ? "सुरक्षा बॉटशी बोला"
                  : "Call Safety Bot"}
            </span>
          </button>

          <button
            type="button"
            disabled={sharing || explicitlyShared}
            onClick={async () => {
              setSharing(true);
              const savedId = await shareThreatWithFamily(
                result,
                "Shared directly from scanner for second review."
              );
              setSharing(false);
              if (savedId) {
                setSharedThreatId(savedId);
                setExplicitlyShared(true);
              }
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-indigo-brand/30 bg-surface px-4 py-2 text-xs font-bold text-indigo-brand hover:bg-indigo-tint/40 disabled:opacity-60"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>
              {sharing
                ? pickText(RESULT_LABELS.sharing, language)
                : explicitlyShared
                  ? hasFamilyRecipient
                    ? pickText(RESULT_LABELS.sharedFamily, language)
                    : sharingState === "sharing_paused"
                      ? pickText(SAVED_ONLY_PAUSED_BTN, language)
                      : pickText(SAVED_ONLY_NO_FAMILY_BTN, language)
                  : language === "hi"
                    ? "परिवार से जांच कराएं"
                    : language === "mr"
                      ? "कुटुंबाकडून तपासा"
                      : "Share With Family"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopySafeSummary()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-xs font-bold text-ink hover:bg-subtle"
          >
            {copiedSummary ? (
              <Check className="h-3.5 w-3.5 text-emerald-700" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-indigo-brand" />
            )}
            <span>
              {copiedSummary
                ? pickText(RESULT_LABELS.copiedVerdict, language)
                : pickText(RESULT_LABELS.copyVerdict, language)}
            </span>
          </button>

          {effectiveThreatId && (
            <button
              type="button"
              onClick={() => openThreatDrawer(effectiveThreatId)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-indigo-brand px-4 py-2 text-xs font-bold text-white hover:bg-indigo-soft"
            >
              <Database className="h-3.5 w-3.5 text-saffron-bright" />
              <span>
                {language === "hi"
                  ? "पूरा अलर्ट देखें"
                  : language === "mr"
                    ? "संपूर्ण अलर्ट पहा"
                    : "Inspect Saved Alert"}
              </span>
            </button>
          )}

          {isHighOrCritical && (
            <a
              href="tel:1930"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700"
            >
              <Phone className="h-3.5 w-3.5" />
              <span>{pickText(RESULT_LABELS.dial1930, language)}</span>
            </a>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowStages((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-ink-secondary hover:bg-black/5 hover:text-ink"
        >
          <span>
            {pickText(RESULT_LABELS.pipelineAudit, language)} (
            {result.stages.length} {pickText(RESULT_LABELS.stagesUnit, language)})
          </span>
          {showStages ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Collapsible 5-Stage Pipeline Audit */}
      {showStages && (
        <div className="space-y-2 rounded-2xl border border-black/10 bg-surface/80 p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
            {pickText(RESULT_LABELS.engineExec, language)} ({result.aiProvider})
          </div>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {result.stages.map((s) => (
              <div
                key={s.stage}
                className="rounded-xl border border-border-warm bg-canvas px-3 py-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2 font-bold text-ink">
                  <span>
                    Stage {s.stage}: {s.name}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] uppercase ${
                      s.status === "flagged"
                        ? "bg-red-100 text-red-800"
                        : s.status === "bypassed" || s.status === "skipped"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-indigo-tint text-indigo-brand"
                    }`}
                  >
                    {s.status}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-ink-secondary">
                  {s.detail}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
