"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Database,
  ExternalLink,
  Headset,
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
import type { AnalysisPipelineResult } from "@/lib/threat-engine/types";

export function AnalysisResultCard({
  result,
}: {
  result: AnalysisPipelineResult;
}) {
  const {
    language,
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

  const isFlagged = result.decision === "flagged_threat";
  const isHighOrCritical = isFlagged && result.riskScore >= 65;
  const isLocalSkip =
    result.decision === "local_benign_skipped_ai" ||
    result.decision === "whitelist_safe";

  const effectiveThreatId = sharedThreatId ?? result.threatId;
  const dynamicQuestions = result.followUpQuestions?.[language] ?? [];

  const borderStyle = isFlagged
    ? isHighOrCritical
      ? "border-red-300 bg-red-50/55"
      : "border-saffron-brand bg-saffron-tint/40"
    : "border-emerald-300 bg-emerald-50/55";

  const decisionBadge =
    result.decision === "whitelist_safe"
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
            : {
                en: "Saved & Shared With Family Circle",
                hi: "सहेजा गया व परिवार के साथ साझा",
                mr: "जतन केले व कुटुंबासोबत शेअर केले",
              }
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
      initialQuestion,
      preferredMode,
      localizedFollowUps: result.followUpQuestions,
    });
  };

  return (
    <section className={`space-y-4 rounded-3xl border-2 p-6 ${borderStyle}`}>
      {/* Header Summary */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <RiskBadge level={result.riskLevel} score={result.riskScore} />
          <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-xs font-bold text-indigo-brand shadow-2xs">
            {isLocalSkip ? (
              <Lock className="h-3 w-3 text-emerald-700" />
            ) : (
              <Cpu className="h-3 w-3 text-saffron-brand" />
            )}
            <span>{pickText(decisionBadge, language)}</span>
          </span>
          {result.cached && (
            <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
              Cached
            </span>
          )}
        </div>
        <h3 className="flex items-center gap-2 text-lg font-extrabold text-ink sm:text-xl">
          {isFlagged ? (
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
            Stored In Your Supabase Vault Timeline
          </div>
          <VaultMediaList attachments={result.vaultAttachments} />
        </div>
      )}

      {/* UPI Anatomy Card when UPI payload present */}
      {result.upiDetails && (
        <div className="space-y-2 rounded-2xl border border-border-warm bg-surface p-4 text-xs">
          {Number.parseFloat(result.upiDetails.am || "0") > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 font-bold text-red-900">
              ⚠️ Entering your UPI PIN for this QR DEDUCTS ₹
              {result.upiDetails.am} — scanning a QR NEVER deposits money!
            </div>
          )}
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <span className="font-semibold text-ink-muted">
                Payee Name (pn)
              </span>
              <div className="mt-0.5 truncate font-bold text-ink">
                {result.upiDetails.pn || "—"}
              </div>
            </div>
            <div>
              <span className="font-semibold text-ink-muted">UPI ID (pa)</span>
              <div className="mt-0.5 truncate font-mono font-bold text-ink">
                {result.upiDetails.pa || "—"}
              </div>
            </div>
            <div>
              <span className="font-semibold text-ink-muted">
                Locked Amount (am)
              </span>
              <div
                className={`mt-0.5 font-mono font-extrabold ${
                  Number.parseFloat(result.upiDetails.am || "0") > 0
                    ? "text-red-700"
                    : "text-emerald-700"
                }`}
              >
                {result.upiDetails.am
                  ? `${result.upiDetails.cu ?? "INR"} ${result.upiDetails.am}`
                  : "None (Open Amount)"}
              </div>
            </div>
            <div>
              <span className="font-semibold text-ink-muted">
                Note / Code (tn/mc)
              </span>
              <div className="mt-0.5 truncate text-ink">
                {[result.upiDetails.tn, result.upiDetails.mc]
                  .filter(Boolean)
                  .join(" • ") || "—"}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Key Evidence Signals & Recommended Steps */}
      <div className="grid gap-3 sm:grid-cols-2">
        {result.ruleSignals.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-border-warm bg-surface/90 p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
              Detected Signals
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
              What To Do Next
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
            URL &amp; Threat Intelligence Checks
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
                  : "No URL feed hit"}
              </span>
            </div>
          ))}
        </div>
      )}

      {result.intelSummary.phoneIntel && (
        <div className="space-y-2 rounded-2xl border border-border-warm bg-surface p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold uppercase tracking-wide text-ink-secondary">
              Caller Telecom &amp; VoIP Check
            </span>
            <span className="rounded-full bg-indigo-tint px-2.5 py-0.5 text-[11px] font-bold text-indigo-brand">
              {result.intelSummary.phoneIntel.fromCache
                ? "Cached Intel (0 Quota)"
                : result.intelSummary.phoneIntel.provider}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-4">
            <div className="rounded-xl bg-canvas p-2.5">
              <div className="text-ink-muted">Line Type</div>
              <div className="mt-0.5 font-bold uppercase text-ink">
                {result.intelSummary.phoneIntel.lineType || "Unknown"}
              </div>
            </div>
            <div className="rounded-xl bg-canvas p-2.5">
              <div className="text-ink-muted">Carrier</div>
              <div className="mt-0.5 truncate font-bold text-ink">
                {result.intelSummary.phoneIntel.carrier || "—"}
              </div>
            </div>
            <div className="rounded-xl bg-canvas p-2.5">
              <div className="text-ink-muted">Region</div>
              <div className="mt-0.5 truncate font-bold text-ink">
                {result.intelSummary.phoneIntel.location || "—"}
              </div>
            </div>
            <div className="rounded-xl bg-canvas p-2.5">
              <div className="text-ink-muted">Risk Rating</div>
              <div className="mt-0.5 font-bold uppercase text-ink">
                {result.intelSummary.phoneIntel.riskLevel || "Normal"}
              </div>
            </div>
          </div>
        </div>
      )}

      {result.intelSummary.emailDomainIntel && (
        <div className="space-y-2 rounded-2xl border border-border-warm bg-surface p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold uppercase tracking-wide text-ink-secondary">
              Sender Domain Authentication Check
            </span>
            <span className="rounded-full bg-indigo-tint px-2.5 py-0.5 text-[11px] font-bold text-indigo-brand">
              {result.intelSummary.emailDomainIntel.fromCache
                ? "Cached Domain (0 Quota)"
                : result.intelSummary.emailDomainIntel.provider}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-xl bg-canvas p-2.5">
              <div className="text-ink-muted">Sender Domain</div>
              <div className="mt-0.5 truncate font-mono font-bold text-ink">
                @{result.intelSummary.emailDomainIntel.domain}
              </div>
            </div>
            <div className="rounded-xl bg-canvas p-2.5">
              <div className="text-ink-muted">Mail Server (MX)</div>
              <div
                className={`mt-0.5 font-bold ${
                  result.intelSummary.emailDomainIntel.hasMxRecords
                    ? "text-emerald-700"
                    : "text-red-700"
                }`}
              >
                {result.intelSummary.emailDomainIntel.hasMxRecords
                  ? "Valid MX Record"
                  : "No Valid MX Record"}
              </div>
            </div>
            <div className="rounded-xl bg-canvas p-2.5">
              <div className="text-ink-muted">Domain Type</div>
              <div className="mt-0.5 font-bold text-ink">
                {result.intelSummary.emailDomainIntel.isDisposable
                  ? "Disposable Burner Domain ⚠️"
                  : result.intelSummary.emailDomainIntel.isFreeEmail
                    ? "Public Webmail"
                    : "Custom / Org Domain"}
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
                ? "Sharing..."
                : explicitlyShared
                  ? "Shared With Family"
                  : language === "hi"
                    ? "परिवार से जांच कराएं"
                    : language === "mr"
                      ? "कुटुंबाकडून तपासा"
                      : "Share With Family"}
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
              <span>Dial 1930 Helpline</span>
            </a>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowStages((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-ink-secondary hover:bg-black/5 hover:text-ink"
        >
          <span>Pipeline Audit ({result.stages.length} Stages)</span>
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
            Engine Execution ({result.aiProvider})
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
