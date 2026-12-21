"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  Camera,
  FileText,
  Mail,
  Mic,
  Phone,
  QrCode,
  Sparkles,
  Upload,
} from "lucide-react";
import { AnalysisResultCard } from "@/components/AnalysisResultCard";
import { RiskBadge, SourceIcon } from "@/components/RiskBadge";
import {
  type AnalyzePayload,
  useUnityVault,
} from "@/components/UnityVaultProvider";
import { PROTECTION_MODULES } from "@/data/mockThreats";
import {
  formatRelativeTime,
  MODULE_WORKSPACE_COPY,
  pickText,
  UI_COPY,
} from "@/data/translations";
import { decodeQrFromImageFile } from "@/lib/qrImageDecode";
import type { AnalysisPipelineResult } from "@/lib/threat-engine/types";
import type { ModuleSlug } from "@/types/unityvault";

const DEFAULT_UPI_SAMPLE =
  "upi://pay?pa=cashback-claim77@okaxis&pn=Reward%20Claim%20Desk&am=4999.00&cu=INR";

export function ModuleWorkspaceView({ slug }: { slug: ModuleSlug }) {
  const { language, threats, openThreatDrawer, analyzeThreat } =
    useUnityVault();

  const meta =
    PROTECTION_MODULES.find((m) => m.slug === slug) ?? PROTECTION_MODULES[0];
  const moduleThreats = threats.filter((t) => t.source === meta.source);

  const [sampleInput, setSampleInput] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailSender, setEmailSender] = useState("");
  const [qrInput, setQrInput] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] =
    useState<AnalysisPipelineResult | null>(null);

  const runLiveAnalysis = async (payload: AnalyzePayload) => {
    setAnalyzing(true);
    const res = await analyzeThreat(payload);
    setAnalyzing(false);
    if (res) {
      setAnalysisResult(res);
    }
  };

  const handleFileAnalyze = async (
    files: FileList | null,
    source: AnalyzePayload["source"],
    contextText?: string
  ) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    let decodedQr: string | undefined;
    if (file.type.startsWith("image/")) {
      const qr = await decodeQrFromImageFile(file);
      if (qr) {
        decodedQr = qr;
        if (source === "qr") {
          setQrInput(qr);
        }
      }
    }
    await runLiveAnalysis({
      source,
      text: decodedQr ? decodedQr : contextText,
      qrString: decodedQr,
      files: [file],
    });
  };

  const displayedUpi = analysisResult?.upiDetails ?? null;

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
                disabled={analyzing || !sampleInput.trim()}
                onClick={() =>
                  runLiveAnalysis({ source: "message", text: sampleInput })
                }
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-soft disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4 text-saffron-bright" />
                <span>
                  {analyzing
                    ? "Analyzing..."
                    : pickText(MODULE_WORKSPACE_COPY.previewCheckBtn, language)}
                </span>
              </button>
              <button
                type="button"
                disabled={analyzing}
                onClick={() => {
                  const txt =
                    "MSEDCL Alert: Electricity disconnected tonight 9:30 PM. Call 9820400120 or open http://msedcl-pay-verify.in";
                  setSampleInput(txt);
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
            <label
              className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-indigo-brand/30 bg-surface px-4 py-2.5 text-sm font-bold text-indigo-brand hover:bg-indigo-tint/40 ${
                analyzing ? "pointer-events-none opacity-60" : ""
              }`}
            >
              <Upload className="h-4 w-4" />
              <span>
                {analyzing
                  ? "Inspecting file..."
                  : pickText(MODULE_WORKSPACE_COPY.pdfBtn, language)}
              </span>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
                disabled={analyzing}
                onChange={(e) => {
                  void handleFileAnalyze(
                    e.target.files,
                    "message",
                    sampleInput.trim() || undefined
                  );
                  e.target.value = "";
                }}
                className="hidden"
              />
            </label>
          </div>
        </section>
      )}

      {slug === "qr-guard" && (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-border-warm bg-surface p-6">
            <h2 className="text-lg font-extrabold text-ink">
              {pickText(MODULE_WORKSPACE_COPY.qrScannerTitle, language)}
            </h2>
            <p className="text-xs text-ink-secondary">
              {pickText(MODULE_WORKSPACE_COPY.qrScannerDesc, language)}
            </p>
            <textarea
              rows={3}
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder={DEFAULT_UPI_SAMPLE}
              className="w-full rounded-2xl border border-border-warm bg-canvas p-3.5 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-indigo-brand focus:outline-none"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={analyzing}
                onClick={() => {
                  const target = qrInput.trim() || DEFAULT_UPI_SAMPLE;
                  setQrInput(target);
                  void runLiveAnalysis({
                    source: "qr",
                    qrString: target,
                    text: target,
                  });
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-brand px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-soft disabled:opacity-60"
              >
                <QrCode className="h-4 w-4 text-saffron-bright" />
                <span>
                  {analyzing
                    ? "Analyzing QR..."
                    : pickText(MODULE_WORKSPACE_COPY.qrSimulateBtn, language)}
                </span>
              </button>

              <label
                className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-indigo-brand/30 bg-canvas px-4 py-2.5 text-xs font-bold text-indigo-brand hover:bg-indigo-tint/40 ${
                  analyzing ? "pointer-events-none opacity-60" : ""
                }`}
              >
                <Camera className="h-4 w-4" />
                <span>Upload QR Photo</span>
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,image/*"
                  disabled={analyzing}
                  onChange={(e) => {
                    void handleFileAnalyze(
                      e.target.files,
                      "qr",
                      qrInput.trim() ||
                        "Decode and inspect any QR code or UPI/URL inside this image"
                    );
                    e.target.value = "";
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="space-y-4 rounded-3xl border border-border-warm bg-surface p-6">
            <h2 className="text-lg font-extrabold text-ink">
              {pickText(MODULE_WORKSPACE_COPY.qrAnatomyTitle, language)}
            </h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-canvas p-3">
                <span className="text-ink-secondary">
                  {pickText(MODULE_WORKSPACE_COPY.qrPaLabel, language)}
                </span>
                <span className="truncate font-mono font-bold text-ink">
                  {displayedUpi?.pa ?? "Run scan to decode pa"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-xl bg-canvas p-3">
                <span className="text-ink-secondary">
                  {pickText(MODULE_WORKSPACE_COPY.qrPnLabel, language)}
                </span>
                <span className="truncate font-bold text-ink">
                  {displayedUpi?.pn ?? "Run scan to decode pn"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-xl bg-red-50 p-3 text-red-900">
                <span className="font-semibold">
                  {pickText(MODULE_WORKSPACE_COPY.qrAmLabel, language)}
                </span>
                <span className="font-mono font-extrabold">
                  {displayedUpi?.am
                    ? `${displayedUpi.cu ?? "INR"} ${displayedUpi.am}`
                    : "—"}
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
                disabled={analyzing}
                onClick={() => {
                  const num = sampleInput.trim() || "+91 81092 34904";
                  setSampleInput(num);
                  void runLiveAnalysis({
                    source: "call",
                    phoneNumber: num,
                    text: `Incoming call check for number ${num}`,
                  });
                }}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-indigo-brand px-5 text-sm font-bold text-white hover:bg-indigo-soft disabled:opacity-60"
              >
                <Phone className="h-4 w-4 text-saffron-bright" />
                <span>
                  {analyzing
                    ? "..."
                    : pickText(MODULE_WORKSPACE_COPY.callCheckBtn, language)}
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
            <label
              className={`inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-indigo-brand/30 bg-indigo-tint/50 px-4 py-3 text-sm font-bold text-indigo-brand hover:bg-indigo-tint ${
                analyzing ? "pointer-events-none opacity-60" : ""
              }`}
            >
              <Mic className="h-4 w-4" />
              <span>
                {analyzing
                  ? "Analyzing audio..."
                  : pickText(MODULE_WORKSPACE_COPY.audioBtn, language)}
              </span>
              <input
                type="file"
                accept=".mp3,.wav,.m4a,.ogg,.webm,audio/*"
                disabled={analyzing}
                onChange={(e) => {
                  void handleFileAnalyze(
                    e.target.files,
                    "call",
                    "Listen carefully to this call recording or voice note for Digital Arrest, CBI/TRAI impersonation, KYC/OTP coercion, or urgency."
                  );
                  e.target.value = "";
                }}
                className="hidden"
              />
            </label>
          </div>
        </section>
      )}

      {slug === "email-monitoring" && (
        <section className="space-y-4 rounded-3xl border border-border-warm bg-surface p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-indigo-tint px-3 py-1 text-xs font-bold text-indigo-brand">
                <Mail className="h-3.5 w-3.5" />
                <span>Google OAuth 2.0 • gmail.readonly (Phase 6)</span>
              </div>
              <h2 className="text-xl font-extrabold text-ink">
                {pickText(MODULE_WORKSPACE_COPY.emailTitle, language)}
              </h2>
              <p className="max-w-2xl text-sm text-ink-secondary">
                {pickText(MODULE_WORKSPACE_COPY.emailDesc, language)}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={emailSender}
              onChange={(e) => setEmailSender(e.target.value)}
              placeholder="Sender email (e.g. support@sbi-kyc-update.com)"
              className="h-11 rounded-xl border border-border-warm bg-canvas px-3.5 text-sm text-ink focus:border-indigo-brand focus:outline-none"
            />
            <input
              type="text"
              value={emailSubject}
              onChange={(e) => setEmailSubject(e.target.value)}
              placeholder="Email subject (e.g. Urgent PAN KYC Suspension)"
              className="h-11 rounded-xl border border-border-warm bg-canvas px-3.5 text-sm text-ink focus:border-indigo-brand focus:outline-none"
            />
          </div>
          <textarea
            rows={3}
            value={sampleInput}
            onChange={(e) => setSampleInput(e.target.value)}
            placeholder="Paste suspicious email body or phishing link here..."
            className="w-full rounded-2xl border border-border-warm bg-canvas p-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-indigo-brand focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={analyzing || (!sampleInput.trim() && !emailSubject.trim())}
              onClick={() =>
                runLiveAnalysis({
                  source: "email",
                  senderLabel: emailSender.trim() || undefined,
                  subject: emailSubject.trim() || undefined,
                  text: sampleInput.trim(),
                })
              }
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-soft disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4 text-saffron-bright" />
              <span>
                {analyzing
                  ? "Scanning..."
                  : pickText(MODULE_WORKSPACE_COPY.emailBtn, language)}
              </span>
            </button>
            <button
              type="button"
              disabled={analyzing}
              onClick={() => {
                setEmailSender("alert@sbi-kyc-verify-now.in");
                setEmailSubject("Urgent: Account frozen in 24 hours unless PAN KYC updated");
                setSampleInput(
                  "Dear Customer, your netbanking PAN KYC expired today. Update immediately at http://sbi-kyc-verify-now.in or share OTP."
                );
              }}
              className="rounded-xl border border-border-warm bg-subtle px-4 py-2.5 text-xs font-bold text-ink hover:bg-indigo-tint"
            >
              Load Phishing Sample
            </button>
          </div>
        </section>
      )}

      {/* Live Analysis Result */}
      {analysisResult && <AnalysisResultCard result={analysisResult} />}

      {/* Alerts From This Module */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-indigo-brand">
          {pickText(MODULE_WORKSPACE_COPY.moduleAlertsHeading, language)}
        </h2>
        <div className="space-y-3">
          {moduleThreats.length === 0 ? (
            <div className="rounded-2xl border border-border-warm bg-surface p-6 text-center text-sm text-ink-secondary">
              No flagged alerts recorded from this tool yet. Run a live check above to verify!
            </div>
          ) : (
            moduleThreats.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-border-warm bg-surface p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <RiskBadge level={item.riskLevel} score={item.riskScore} />
                    <span className="text-xs text-ink-muted">
                      {formatRelativeTime(item.createdAt, language)}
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
            ))
          )}
        </div>
      </section>
    </div>
  );
}
