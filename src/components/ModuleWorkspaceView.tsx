"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  FileText,
  Mail,
  Mic,
  Phone,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { RiskBadge, SourceIcon } from "@/components/RiskBadge";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { PROTECTION_MODULES } from "@/data/mockThreats";
import {
  MODULE_WORKSPACE_COPY,
  pickText,
  UI_COPY,
} from "@/data/translations";
import type { LocalizedText, ModuleSlug } from "@/types/unityvault";

export function ModuleWorkspaceView({ slug }: { slug: ModuleSlug }) {
  const { language, threats, openThreatDrawer } = useUnityVault();

  const meta =
    PROTECTION_MODULES.find((m) => m.slug === slug) ?? PROTECTION_MODULES[0];
  const moduleThreats = threats.filter((t) => t.source === meta.source);

  const [sampleInput, setSampleInput] = useState("");
  const [previewResult, setPreviewResult] = useState<{
    score: number;
    reasons: LocalizedText[];
  } | null>(null);

  const defaultReasons: LocalizedText[] = [
    {
      en: "Urgency or fear phrasing detected",
      hi: "जल्दबाजी या डर दिखाने वाली भाषा मिली",
      mr: "घाबरवणारी किंवा तातडीची भाषा आढळली",
    },
    {
      en: "Unverified external link or payment handle",
      hi: "अप्रमाणित बाहरी लिंक या भुगतान आईडी",
      mr: "अप्रमाणित बाहेरील लिंक किंवा पेमेंट पत्ता",
    },
    {
      en: "Matches known Indian consumer fraud patterns",
      hi: "ज्ञात भारतीय ऑनलाइन धोखाधड़ी पैटर्न से मेल खाता है",
      mr: "ज्ञात भारतीय ऑनलाइन फसवणूक पद्धतीशी जुळते",
    },
  ];

  const runPreviewAnalysis = (
    textValue: string,
    presetReasons?: LocalizedText[]
  ) => {
    if (!textValue.trim()) return;
    setPreviewResult({
      score: 91,
      reasons: presetReasons ?? defaultReasons,
    });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 pb-20 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-sm font-bold text-ink-secondary hover:bg-subtle hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{pickText(UI_COPY.backToShield, language)}</span>
        </Link>

        <div className="flex flex-wrap gap-1.5">
          {PROTECTION_MODULES.map((mod) => (
            <Link
              key={mod.slug}
              href={`/tools/${mod.slug}`}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                mod.slug === slug
                  ? "bg-indigo-brand text-white"
                  : "border border-border-warm bg-surface text-ink-secondary hover:bg-subtle"
              }`}
            >
              {pickText(mod.title, language)}
            </Link>
          ))}
        </div>
      </div>

      {/* Module Hero */}
      <section className="rounded-3xl bg-indigo-brand p-6 text-white shadow-lg sm:p-7">
        <div className="flex items-start gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-saffron-brand text-white">
            <SourceIcon source={meta.source} className="h-7 w-7" />
          </span>
          <div>
            <span className="inline-block rounded-full bg-white/15 px-3 py-0.5 text-xs font-bold text-saffron-tint">
              {pickText(meta.badgeText, language)}
            </span>
            <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">
              {pickText(meta.title, language)}
            </h1>
            <p className="mt-1 text-sm text-indigo-100 sm:text-base">
              {pickText(meta.subtitle, language)}
            </p>
          </div>
        </div>
        <p className="mt-4 rounded-2xl bg-white/10 px-4 py-2.5 text-xs text-indigo-100">
          <strong>
            {pickText(MODULE_WORKSPACE_COPY.architecturePrefix, language)}
          </strong>{" "}
          {pickText(meta.techSummary, language)}
        </p>
      </section>

      {/* Module-Specific Workspace */}
      {slug === "message-guard" && (
        <section className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-4 rounded-3xl border border-border-warm bg-surface p-6 lg:col-span-3">
            <h2 className="text-lg font-extrabold text-ink">
              {pickText(MODULE_WORKSPACE_COPY.messageCardTitle, language)}
            </h2>
            <p className="text-sm text-ink-secondary">
              {pickText(MODULE_WORKSPACE_COPY.messageCardDesc, language)}
            </p>
            <textarea
              rows={4}
              value={sampleInput}
              onChange={(e) => setSampleInput(e.target.value)}
              placeholder={pickText(
                MODULE_WORKSPACE_COPY.messageTextareaPlaceholder,
                language
              )}
              className="w-full rounded-2xl border border-border-warm bg-canvas p-4 text-sm text-ink placeholder:text-ink-muted focus:border-indigo-brand focus:outline-none"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => runPreviewAnalysis(sampleInput)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-soft"
              >
                <Sparkles className="h-4 w-4 text-saffron-bright" />
                <span>
                  {pickText(MODULE_WORKSPACE_COPY.previewCheckBtn, language)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const txt =
                    "MSEDCL Alert: Electricity disconnected tonight 9:30 PM. Call 9820400120 or open http://msedcl-pay-verify.in";
                  setSampleInput(txt);
                  runPreviewAnalysis(txt, [
                    {
                      en: "Utility disconnection fear trigger",
                      hi: "बिजली कटने का डर दिखाकर दबाव बनाना",
                      mr: "वीज कनेक्शन बंद करण्याची भीती दाखवणे",
                    },
                    {
                      en: "Personal mobile number posing as officer",
                      hi: "अधिकारी बनकर निजी मोबाइल नंबर देना",
                      mr: "अधिकारी असल्याचे भासवणारा खाजगी नंबर",
                    },
                    {
                      en: "Lookalike URL (msedcl-pay-verify.in)",
                      hi: "नकली मिलता-जुलता डोमेन (msedcl-pay-verify.in)",
                      mr: "बनावट दिसणारी वेबसाइट (msedcl-pay-verify.in)",
                    },
                  ]);
                }}
                className="rounded-xl border border-border-warm bg-subtle px-4 py-2.5 text-xs font-bold text-ink hover:bg-indigo-tint"
              >
                {pickText(MODULE_WORKSPACE_COPY.loadPresetBtn, language)}
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-between space-y-4 rounded-3xl border border-dashed border-indigo-brand/30 bg-canvas p-6 lg:col-span-2">
            <div className="space-y-3">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-saffron-tint text-saffron-brand">
                <FileText className="h-6 w-6" />
              </span>
              <h3 className="text-base font-bold text-ink">
                {pickText(MODULE_WORKSPACE_COPY.pdfTitle, language)}
              </h3>
              <p className="text-xs leading-relaxed text-ink-secondary">
                {pickText(MODULE_WORKSPACE_COPY.pdfDesc, language)}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                runPreviewAnalysis("Uploaded fake electricity bill PDF", [
                  {
                    en: "PDF contains unverified payment QR code",
                    hi: "PDF में अप्रमाणित भुगतान QR कोड मिला",
                    mr: "PDF मध्ये अप्रमाणित पेमेंट QR कोड आढळला",
                  },
                  {
                    en: "Threatens same-night service disconnection",
                    hi: "आज ही बिजली कटने की धमकी दी गई है",
                    mr: "आज रात्रीच सेवा बंद करण्याची धमकी दिली आहे",
                  },
                ])
              }
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-indigo-brand/30 bg-surface px-4 py-2.5 text-sm font-bold text-indigo-brand hover:bg-indigo-tint/40"
            >
              <Upload className="h-4 w-4" />
              <span>{pickText(MODULE_WORKSPACE_COPY.pdfBtn, language)}</span>
            </button>
          </div>
        </section>
      )}

      {slug === "qr-guard" && (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-border-warm bg-surface p-6">
            <h2 className="text-lg font-extrabold text-ink">
              {pickText(MODULE_WORKSPACE_COPY.qrScannerTitle, language)}
            </h2>
            <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border-2 border-dashed border-indigo-brand/30 bg-canvas p-6 text-center">
              <Camera className="h-10 w-10 text-indigo-brand" />
              <p className="mt-3 text-sm font-bold text-ink">
                {pickText(MODULE_WORKSPACE_COPY.qrScannerDesc, language)}
              </p>
              <button
                type="button"
                onClick={() =>
                  runPreviewAnalysis(
                    "upi://pay?pa=cashback-claim77@okaxis&pn=Reward%20Claim%20Desk&am=4999.00&cu=INR",
                    [
                      {
                        en: "Pre-filled debit amount: ₹4,999.00",
                        hi: "पहले से भरी कटौती राशि: ₹4,999.00",
                        mr: "आधीच भरलेली कपात रक्कम: ₹४,९९९.००",
                      },
                      {
                        en: "Deceptive label: 'Reward Claim Desk'",
                        hi: "भ्रामक नाम: 'Reward Claim Desk'",
                        mr: "फसवे नाव: 'Reward Claim Desk'",
                      },
                      {
                        en: "Rule Alert: Scanning QR + PIN sends money, never receives it",
                        hi: "चेतावनी: QR स्कैन व PIN डालने से पैसे कटते हैं, मिलते नहीं",
                        mr: "नियम इशारा: QR स्कॅन व PIN मुळे पैसे जातात, मिळत नाहीत",
                      },
                    ]
                  )
                }
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-brand px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-soft"
              >
                <QrCode className="h-4 w-4 text-saffron-bright" />
                <span>
                  {pickText(MODULE_WORKSPACE_COPY.qrSimulateBtn, language)}
                </span>
              </button>
            </div>
          </div>

          <div className="space-y-4 rounded-3xl border border-border-warm bg-surface p-6">
            <h2 className="text-lg font-extrabold text-ink">
              {pickText(MODULE_WORKSPACE_COPY.qrAnatomyTitle, language)}
            </h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between rounded-xl bg-canvas p-3">
                <span className="text-ink-secondary">
                  {pickText(MODULE_WORKSPACE_COPY.qrPaLabel, language)}
                </span>
                <span className="font-mono font-bold text-ink">
                  cashback-claim77@okaxis
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-canvas p-3">
                <span className="text-ink-secondary">
                  {pickText(MODULE_WORKSPACE_COPY.qrPnLabel, language)}
                </span>
                <span className="font-bold text-ink">Reward Claim Desk</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-red-50 p-3 text-red-900">
                <span className="font-semibold">
                  {pickText(MODULE_WORKSPACE_COPY.qrAmLabel, language)}
                </span>
                <span className="font-mono font-extrabold">
                  {pickText(MODULE_WORKSPACE_COPY.qrDebitTag, language)}
                </span>
              </div>
            </div>
            <div className="rounded-2xl border border-saffron-brand/40 bg-saffron-tint/70 p-4 text-xs leading-relaxed text-amber-950">
              {pickText(MODULE_WORKSPACE_COPY.qrGoldenRule, language)}
            </div>
          </div>
        </section>
      )}

      {slug === "call-intelligence" && (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-border-warm bg-surface p-6">
            <h2 className="text-lg font-extrabold text-ink">
              {pickText(MODULE_WORKSPACE_COPY.callTitle, language)}
            </h2>
            <div className="flex gap-2">
              <input
                type="tel"
                value={sampleInput}
                onChange={(e) => setSampleInput(e.target.value)}
                placeholder="+91 81092 34904"
                className="h-12 flex-1 rounded-xl border border-border-warm bg-canvas px-4 font-mono text-sm text-ink focus:border-indigo-brand focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  runPreviewAnalysis(sampleInput || "+91 81092 34904", [
                    {
                      en: "10-digit personal mobile claiming to be bank or TRAI",
                      hi: "बैंक या TRAI बनकर कॉल करने वाला निजी 10-अंकीय नंबर",
                      mr: "बँक किंवा TRAI असल्याचे भासवणारा खाजगी १० अंकी नंबर",
                    },
                    {
                      en: "Official bank service calls use 1600-series numbers",
                      hi: "आधिकारिक बैंक सेवा कॉल 1600 सीरीज का उपयोग करते हैं",
                      mr: "अधिकृत बँक सेवा कॉल्स १६०० सीरिज वापरतात",
                    },
                    {
                      en: "Reported in community fraud directory",
                      hi: "सामुदायिक धोखाधड़ी सूची में रिपोर्ट किया गया",
                      mr: "फसवणूक नंबर यादीत नोंदवलेला",
                    },
                  ])
                }
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-indigo-brand px-5 text-sm font-bold text-white hover:bg-indigo-soft"
              >
                <Phone className="h-4 w-4 text-saffron-bright" />
                <span>
                  {pickText(MODULE_WORKSPACE_COPY.callCheckBtn, language)}
                </span>
              </button>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              {pickText(MODULE_WORKSPACE_COPY.callNote, language)}
            </p>
          </div>

          <div className="space-y-4 rounded-3xl border border-border-warm bg-surface p-6">
            <h2 className="text-lg font-extrabold text-ink">
              {pickText(MODULE_WORKSPACE_COPY.audioTitle, language)}
            </h2>
            <p className="text-sm text-ink-secondary">
              {pickText(MODULE_WORKSPACE_COPY.audioDesc, language)}
            </p>
            <button
              type="button"
              onClick={() =>
                runPreviewAnalysis("Voice clip: Fake TRAI arrest threat", [
                  {
                    en: "Coercive impersonation ('CBI / TRAI parcel seized')",
                    hi: "धमकी भरा नाटक ('CBI / TRAI पार्सल जब्त')",
                    mr: "धमकीची बतावणी ('CBI / TRAI पार्सल जप्त')",
                  },
                  {
                    en: "Demands secrecy from family members",
                    hi: "परिवार से बात छिपाने का दबाव",
                    mr: "कुटुंबापासून लपवून ठेवण्याचा दबाव",
                  },
                ])
              }
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-indigo-brand/30 bg-indigo-tint/50 px-4 py-3 text-sm font-bold text-indigo-brand hover:bg-indigo-tint"
            >
              <Mic className="h-4 w-4" />
              <span>{pickText(MODULE_WORKSPACE_COPY.audioBtn, language)}</span>
            </button>
          </div>
        </section>
      )}

      {slug === "email-monitoring" && (
        <section className="rounded-3xl border border-border-warm bg-surface p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-indigo-tint px-3 py-1 text-xs font-bold text-indigo-brand">
                <Mail className="h-3.5 w-3.5" />
                <span>Google OAuth 2.0 • gmail.readonly</span>
              </div>
              <h2 className="text-xl font-extrabold text-ink">
                {pickText(MODULE_WORKSPACE_COPY.emailTitle, language)}
              </h2>
              <p className="max-w-2xl text-sm text-ink-secondary">
                {pickText(MODULE_WORKSPACE_COPY.emailDesc, language)}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                runPreviewAnalysis("Gmail scan preview", [
                  {
                    en: "Sender domain spoofs official bank domain",
                    hi: "प्रेषक ईमेल असली बैंक डोमेन की नकल करता है",
                    mr: "पाठवणारा पत्ता खऱ्या बँक डोमेनची नक्कल करतो",
                  },
                  {
                    en: "Urgent 24-hour KYC suspension warning",
                    hi: "24 घंटे में KYC बंद होने की धमकी",
                    mr: "२४ तासांत KYC बंद होण्याची धमकी",
                  },
                ])
              }
              className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-2xl bg-indigo-brand px-5 py-3 text-sm font-bold text-white hover:bg-indigo-soft"
            >
              <ShieldCheck className="h-4 w-4 text-saffron-bright" />
              <span>{pickText(MODULE_WORKSPACE_COPY.emailBtn, language)}</span>
            </button>
          </div>
        </section>
      )}

      {/* Preview Result */}
      {previewResult && (
        <section className="rounded-3xl border-2 border-saffron-brand bg-saffron-tint/40 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-base font-extrabold text-amber-950">
              <ShieldAlert className="h-5 w-5 text-red-600" />
              <span>
                {pickText(MODULE_WORKSPACE_COPY.previewResultHeader, language)}
              </span>
            </div>
            <span className="rounded-full bg-red-600 px-3 py-1 font-mono text-xs font-bold text-white">
              {previewResult.score}/100
            </span>
          </div>
          <ul className="mt-3 space-y-1.5 text-sm text-ink">
            {previewResult.reasons.map((r, idx) => (
              <li key={idx} className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-saffron-brand" />
                <span>{pickText(r, language)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Alerts From This Module */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-indigo-brand">
          {pickText(MODULE_WORKSPACE_COPY.moduleAlertsHeading, language)}
        </h2>
        <div className="space-y-3">
          {moduleThreats.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-border-warm bg-surface p-4 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <RiskBadge level={item.riskLevel} score={item.riskScore} />
                  <span className="text-xs text-ink-muted">
                    {pickText(item.detectedAtLabel, language)}
                  </span>
                </div>
                <h3 className="font-bold text-ink">
                  {pickText(item.title, language)}
                </h3>
                <p className="text-xs text-ink-secondary">
                  {pickText(item.explanation, language)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openThreatDrawer(item.id)}
                className="shrink-0 rounded-xl bg-indigo-brand px-4 py-2 text-xs font-bold text-white hover:bg-indigo-soft"
              >
                {pickText(UI_COPY.inspectAction, language)}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
