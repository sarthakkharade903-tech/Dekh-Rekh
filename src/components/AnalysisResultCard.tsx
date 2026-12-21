"use client";

import {
  CheckCircle2,
  Cpu,
  Database,
  ExternalLink,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { RiskBadge } from "@/components/RiskBadge";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { pickText } from "@/data/translations";
import type { AnalysisPipelineResult } from "@/lib/threat-engine/types";

export function AnalysisResultCard({
  result,
}: {
  result: AnalysisPipelineResult;
}) {
  const { language, openThreatDrawer } = useUnityVault();

  const isFlagged = result.decision === "flagged_threat";
  const isLocalSkip =
    result.decision === "local_benign_skipped_ai" ||
    result.decision === "whitelist_safe";

  const borderStyle = isFlagged
    ? result.riskScore >= 65
      ? "border-red-300 bg-red-50/60"
      : "border-saffron-brand bg-saffron-tint/45"
    : "border-emerald-300 bg-emerald-50/60";

  const decisionBadge =
    result.decision === "whitelist_safe"
      ? {
          en: "Trusted Whitelist • 0 AI Calls",
          hi: "भरोसेमंद सूची • 0 AI कॉल",
          mr: "विश्वासार्ह यादी • 0 AI कॉल",
        }
      : result.decision === "local_benign_skipped_ai"
        ? {
            en: "Cleared Locally • Privacy Kept",
            hi: "स्थानीय जांच सुरक्षित • AI नहीं भेजा",
            mr: "स्थानिक तपासणी सुरक्षित • AI कडे पाठवले नाही",
          }
        : result.savedToDatabase
          ? {
              en: "Saved to Threat Feed",
              hi: "अलर्ट फ़ीड में सहेजा गया",
              mr: "अलर्ट फीडमध्ये जतन केले",
            }
          : {
              en: "Analyzed • Low Risk",
              hi: "जांचा गया • कम जोखिम",
              mr: "तपासले • कमी धोका",
            };

  return (
    <section className={`space-y-4 rounded-3xl border-2 p-6 ${borderStyle}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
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
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-ink">
            {isFlagged ? (
              <ShieldAlert className="h-5 w-5 shrink-0 text-red-600" />
            ) : (
              <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-700" />
            )}
            <span>{pickText(result.title, language)}</span>
          </h3>
        </div>

        {result.threatId && (
          <button
            type="button"
            onClick={() => openThreatDrawer(result.threatId!)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-brand px-4 py-2 text-xs font-bold text-white hover:bg-indigo-soft"
          >
            <Database className="h-3.5 w-3.5 text-saffron-bright" />
            <span>
              {language === "hi"
                ? "पूरा अलर्ट खोलें"
                : language === "mr"
                  ? "संपूर्ण अलर्ट उघडा"
                  : "Inspect Saved Alert"}
            </span>
          </button>
        )}
      </div>

      <p className="rounded-2xl bg-surface/90 p-4 text-sm leading-relaxed text-ink">
        {pickText(result.explanation, language)}
      </p>

      {result.upiDetails && (
        <div className="grid gap-2 rounded-2xl border border-border-warm bg-surface p-3.5 text-xs sm:grid-cols-3">
          <div>
            <span className="font-semibold text-ink-muted">UPI Payee (pa)</span>
            <div className="mt-0.5 truncate font-mono font-bold text-ink">
              {result.upiDetails.pa || "—"}
            </div>
          </div>
          <div>
            <span className="font-semibold text-ink-muted">Payee Name (pn)</span>
            <div className="mt-0.5 truncate font-bold text-ink">
              {result.upiDetails.pn || "—"}
            </div>
          </div>
          <div>
            <span className="font-semibold text-ink-muted">Locked Amount</span>
            <div className="mt-0.5 font-mono font-extrabold text-red-700">
              {result.upiDetails.am
                ? `${result.upiDetails.cu ?? "INR"} ${result.upiDetails.am}`
                : "Not locked"}
            </div>
          </div>
        </div>
      )}

      {result.ruleSignals.length > 0 && (
        <ul className="space-y-1.5 text-sm text-ink">
          {result.ruleSignals.map((r, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-saffron-brand" />
              <span>{pickText(r, language)}</span>
            </li>
          ))}
        </ul>
      )}

      {result.intelSummary.urlChecks.length > 0 && (
        <div className="space-y-1.5 rounded-2xl border border-border-warm bg-surface p-3.5 text-xs">
          <div className="font-bold uppercase tracking-wide text-ink-secondary">
            URL & Threat Intelligence Checks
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

      {/* 5-Stage Pipeline Execution Trace */}
      <div className="space-y-2 border-t border-black/10 pt-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
          Pipeline Execution ({result.aiProvider})
        </div>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {result.stages.map((s) => (
            <div
              key={s.stage}
              className="rounded-xl border border-border-warm bg-surface/85 px-3 py-2 text-xs"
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
    </section>
  );
}
