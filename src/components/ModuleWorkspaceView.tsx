"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Camera,
  ChevronDown,
  ClipboardPaste,
  ExternalLink,
  FileText,
  FlaskConical,
  Globe,
  Headset,
  Lock,
  Mail,
  Mic,
  Phone,
  QrCode,
  Share2,
  ShieldAlert,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { AnalysisResultCard } from "@/components/AnalysisResultCard";
import { QrCameraSideScanner } from "@/components/QrCameraSideScanner";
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
import { extractLocalQrTarget } from "@/lib/upiPreview";
import type { ModuleSlug } from "@/types/unityvault";

const TEST_MESSAGE_SAMPLES = [
  {
    label: "Electricity Cutoff SMS",
    sender: "+91 98204 00120",
    text: "MSEDCL Alert: Electricity disconnected tonight 9:30 PM due to incomplete KYC. Call 9820400120 or open http://msedcl-pay-verify.in",
  },
  {
    label: "Digital Arrest / TRAI Notice",
    sender: "+91 81092 34904",
    text: "TRAI Urgent Notice: Your Aadhaar & SIM will be blocked in 2 hours. Stay on video call with CBI cyber police officer on +91 81092 34904 or transfer verification deposit.",
  },
  {
    label: "Normal Family Text (Privacy Check)",
    sender: "",
    text: "Reached home safely, eating dinner now.",
  },
];

const TEST_QR_SAMPLES = [
  {
    label: "Fake Cashback UPI QR (₹4,999 Debit)",
    value:
      "upi://pay?pa=cashback-claim77@okaxis&pn=Reward%20Claim%20Desk&am=4999.00&cu=INR&tn=Claim%20Cashback",
  },
  {
    label: "Normal Shop Receive QR (Safe Check)",
    value: "upi://pay?pa=sharma.kirana@okicici&pn=Sharma%20Kirana%20Store&cu=INR",
  },
  {
    label: "Suspicious KYC Link QR",
    value: "https://bit.ly/3x-sbi-kyc-verify-now",
  },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ModuleWorkspaceView({ slug }: { slug: ModuleSlug }) {
  const { language, threats, openThreatDrawer, openHelpline, analyzeThreat } =
    useUnityVault();

  const meta =
    PROTECTION_MODULES.find((m) => m.slug === slug) ?? PROTECTION_MODULES[0];
  const moduleThreats = threats.filter((t) => t.source === meta.source);

  const [sampleInput, setSampleInput] = useState("");
  const [senderInput, setSenderInput] = useState("");
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [dragActive, setDragActive] = useState(false);

  const [emailSubject, setEmailSubject] = useState("");
  const [emailSender, setEmailSender] = useState("");

  const [qrInput, setQrInput] = useState("");
  const [qrFilePreview, setQrFilePreview] = useState<{
    name: string;
    url: string;
  } | null>(null);
  const [cameraOpenSlug, setCameraOpenSlug] = useState<ModuleSlug | null>(null);
  const [sampleMenuSlug, setSampleMenuSlug] = useState<ModuleSlug | null>(null);
  const cameraOpen = cameraOpenSlug === slug;
  const showSampleMenu = sampleMenuSlug === slug;

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] =
    useState<AnalysisPipelineResult | null>(null);

  const imagePreviews = useMemo(
    () =>
      queuedFiles.map((file) => ({
        file,
        url: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
      })),
    [queuedFiles]
  );

  useEffect(() => {
    return () => {
      for (const item of imagePreviews) {
        if (item.url) URL.revokeObjectURL(item.url);
      }
    };
  }, [imagePreviews]);

  useEffect(() => {
    return () => {
      if (qrFilePreview?.url) URL.revokeObjectURL(qrFilePreview.url);
    };
  }, [qrFilePreview]);

  const runLiveAnalysis = async (payload: AnalyzePayload) => {
    setAnalyzing(true);
    const res = await analyzeThreat(payload);
    setAnalyzing(false);
    if (res) {
      setAnalysisResult(res);
      if (payload.source === "qr" && res.decodedQrPayload && !qrInput.trim()) {
        setQrInput(res.decodedQrPayload);
      }
    }
    return res;
  };

  const appendFiles = (incoming: FileList | File[]) => {
    const arr = Array.from(incoming).filter((f) => f.size > 0);
    if (arr.length === 0) return;
    setQueuedFiles((prev) => [...prev, ...arr].slice(0, 3));
  };

  const handlePasteMedia = async (
    e: React.ClipboardEvent,
    targetSource: "message" | "qr"
  ) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const pastedImages: File[] = [];
    for (const item of items) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const f = item.getAsFile();
        if (f) pastedImages.push(f);
      }
    }
    if (pastedImages.length > 0) {
      e.preventDefault();
      if (targetSource === "qr") {
        await handleQrFileAnalyze(pastedImages[0]);
      } else {
        appendFiles(pastedImages);
      }
    }
  };

  const handleQrFileAnalyze = async (file: File) => {
    setCameraOpenSlug(null);
    if (file.type.startsWith("image/")) {
      const nextUrl = URL.createObjectURL(file);
      setQrFilePreview({ name: file.name, url: nextUrl });
    }
    const decoded = file.type.startsWith("image/")
      ? await decodeQrFromImageFile(file)
      : null;
    if (decoded) {
      setQrInput(decoded);
    }
    const res = await runLiveAnalysis({
      source: "qr",
      text: decoded || qrInput.trim() || "Inspect uploaded QR code image",
      qrString: decoded || undefined,
      files: [file],
    });
    if (res?.decodedQrPayload) {
      setQrInput(res.decodedQrPayload);
    }
  };

  const handleSingleUpload = async (
    files: FileList | null,
    source: AnalyzePayload["source"],
    contextText?: string
  ) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (source === "qr") {
      await handleQrFileAnalyze(file);
      return;
    }
    await runLiveAnalysis({
      source,
      text: contextText,
      files: [file],
    });
  };

  const qrRawEffective =
    qrInput.trim() || analysisResult?.decodedQrPayload || "";
  const qrTarget = extractLocalQrTarget(qrRawEffective);
  const upiFromAnalysisOrText =
    qrTarget.kind === "upi"
      ? qrTarget.upi
      : analysisResult?.upiDetails ?? null;
  const lockedAmountNum = upiFromAnalysisOrText?.am
    ? Number.parseFloat(upiFromAnalysisOrText.am)
    : 0;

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
        <div className="flex flex-wrap items-start justify-between gap-4">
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

          <div className="flex flex-wrap items-center gap-2">
            {(slug === "message-guard" || slug === "qr-guard") && (
              <Link
                href="/share-target"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 px-3.5 py-2 text-xs font-bold text-white ring-1 ring-white/20 transition-colors hover:bg-white/20"
              >
                <Share2 className="h-3.5 w-3.5 text-saffron-bright" />
                <span>WhatsApp Share Inbox</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() =>
                openHelpline({
                  portalSource: meta.source,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-saffron-brand px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-saffron-bright hover:text-indigo-brand"
            >
              <Headset className="h-3.5 w-3.5" />
              <span>Ask Safety Bot</span>
            </button>
          </div>
        </div>

        <p className="mt-4 rounded-2xl bg-white/10 px-4 py-2.5 text-xs text-indigo-100">
          <strong>
            {pickText(MODULE_WORKSPACE_COPY.architecturePrefix, language)}
          </strong>{" "}
          {pickText(meta.techSummary, language)}
        </p>
      </section>

      {/* MESSAGE GUARD — Clean Scanner + Drag & Drop / Paste (Max 3 Files) */}
      {slug === "message-guard" && (
        <section
          onPaste={(e) => void handlePasteMedia(e, "message")}
          className="grid gap-6 lg:grid-cols-5"
        >
          <div className="space-y-4 rounded-3xl border border-border-warm bg-surface p-6 lg:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-ink">
                {pickText(MODULE_WORKSPACE_COPY.messageCardTitle, language)}
              </h2>
              <div className="relative flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-1 text-[11px] font-semibold text-ink-secondary">
                  <ClipboardPaste className="h-3 w-3 text-saffron-brand" />
                  Ctrl+V image
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSampleMenuSlug((curr) => (curr === slug ? null : slug))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-border-warm bg-canvas px-2.5 py-1 text-[11px] font-bold text-ink-secondary hover:bg-subtle hover:text-ink"
                >
                  <FlaskConical className="h-3 w-3 text-indigo-brand" />
                  <span>Try Sample</span>
                  <ChevronDown className="h-3 w-3" />
                </button>

                {showSampleMenu && (
                  <div className="absolute top-8 right-0 z-20 w-64 space-y-1 rounded-2xl border border-border-warm bg-surface p-2 shadow-xl">
                    {TEST_MESSAGE_SAMPLES.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => {
                          setSampleInput(s.text);
                          setSenderInput(s.sender);
                          setSampleMenuSlug(null);
                        }}
                        className="block w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-ink hover:bg-indigo-tint/50"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <input
              type="text"
              value={senderInput}
              onChange={(e) => setSenderInput(e.target.value)}
              placeholder="Optional Sender ID or Phone (e.g. VM-HDFCBK or +91 98204 00120)"
              className="h-10 w-full rounded-xl border border-border-warm bg-canvas px-3.5 text-xs text-ink placeholder:text-ink-muted focus:border-indigo-brand focus:outline-none"
            />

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

            {imagePreviews.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {imagePreviews.map(({ file, url }, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center gap-2 rounded-xl border border-border-warm bg-canvas p-2 text-xs"
                  >
                    {url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={url}
                        alt={file.name}
                        className="h-10 w-10 rounded-lg object-cover"
                      />
                    ) : (
                      <FileText className="h-8 w-8 text-saffron-brand" />
                    )}
                    <div className="max-w-36">
                      <div className="truncate font-bold text-ink">
                        {file.name}
                      </div>
                      <div className="text-[10px] text-ink-muted">
                        {formatBytes(file.size)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setQueuedFiles((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      aria-label="Remove attachment"
                      className="rounded-lg p-1 text-ink-muted hover:bg-red-50 hover:text-red-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              disabled={
                analyzing || (!sampleInput.trim() && queuedFiles.length === 0)
              }
              onClick={async () => {
                const filesToScan = [...queuedFiles];
                let detectedQr: string | undefined;
                const firstImg = filesToScan.find((f) =>
                  f.type.startsWith("image/")
                );
                if (firstImg) {
                  const qr = await decodeQrFromImageFile(firstImg);
                  if (qr) detectedQr = qr;
                }
                await runLiveAnalysis({
                  source: "message",
                  senderLabel: senderInput.trim() || undefined,
                  text: sampleInput.trim(),
                  qrString: detectedQr,
                  files: filesToScan,
                });
              }}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-soft disabled:opacity-55 sm:w-auto"
            >
              <Sparkles className="h-4 w-4 text-saffron-bright" />
              <span>
                {analyzing
                  ? "Analyzing..."
                  : pickText(MODULE_WORKSPACE_COPY.previewCheckBtn, language)}
              </span>
            </button>
          </div>

          {/* Drag & Drop Multi-File Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              if (e.dataTransfer.files?.length) {
                appendFiles(e.dataTransfer.files);
              }
            }}
            className={`flex flex-col justify-between space-y-4 rounded-3xl border-2 border-dashed p-6 transition-colors lg:col-span-2 ${
              dragActive
                ? "border-saffron-brand bg-saffron-tint/40"
                : "border-indigo-brand/30 bg-canvas"
            }`}
          >
            <div className="space-y-3">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-saffron-tint text-saffron-brand">
                <FileText className="h-6 w-6" />
              </span>
              <h3 className="text-base font-bold text-ink">
                {pickText(MODULE_WORKSPACE_COPY.pdfTitle, language)}
              </h3>
              <p className="text-xs leading-relaxed text-ink-secondary">
                Drag &amp; drop up to 3 WhatsApp screenshots (.png, .jpg, .webp)
                or notice PDFs (.pdf) here — or press <strong>Ctrl+V</strong>{" "}
                anywhere inside this workspace.
              </p>
            </div>
            <label
              className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-indigo-brand/30 bg-surface px-4 py-2.5 text-sm font-bold text-indigo-brand hover:bg-indigo-tint/40 ${
                analyzing ? "pointer-events-none opacity-60" : ""
              }`}
            >
              <Upload className="h-4 w-4" />
              <span>Attach Screenshot / PDF (Max 3)</span>
              <input
                type="file"
                multiple
                accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
                disabled={analyzing}
                onChange={(e) => {
                  if (e.target.files) appendFiles(e.target.files);
                  e.target.value = "";
                }}
                className="hidden"
              />
            </label>
          </div>
        </section>
      )}

      {/* QR GUARD — Unified 2-Column Tool (Zero Mode Toggle, Inline Camera) */}
      {slug === "qr-guard" && (
        <section
          onPaste={(e) => void handlePasteMedia(e, "qr")}
          className="grid gap-6 lg:grid-cols-2"
        >
          {/* Left Card: Unified QR & Link Input + Upload + Inline Camera */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const firstFile = e.dataTransfer.files?.[0];
              if (firstFile) {
                void handleQrFileAnalyze(firstFile);
              }
            }}
            className={`space-y-4 rounded-3xl border bg-surface p-6 ${
              dragActive ? "border-saffron-brand" : "border-border-warm"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-ink">
                {pickText(MODULE_WORKSPACE_COPY.qrScannerTitle, language)}
              </h2>
              <div className="relative flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setSampleMenuSlug((curr) => (curr === slug ? null : slug))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-border-warm bg-canvas px-2.5 py-1 text-[11px] font-bold text-ink-secondary hover:bg-subtle hover:text-ink"
                >
                  <FlaskConical className="h-3 w-3 text-indigo-brand" />
                  <span>Try Sample</span>
                  <ChevronDown className="h-3 w-3" />
                </button>
                {showSampleMenu && (
                  <div className="absolute top-8 right-0 z-20 w-64 space-y-1 rounded-2xl border border-border-warm bg-surface p-2 shadow-xl">
                    {TEST_QR_SAMPLES.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => {
                          setQrInput(s.value);
                          setQrFilePreview(null);
                          setSampleMenuSlug(null);
                        }}
                        className="block w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-ink hover:bg-indigo-tint/50"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <p className="text-xs leading-relaxed text-ink-secondary">
              {pickText(MODULE_WORKSPACE_COPY.qrScannerDesc, language)} Drag
              &amp; drop a QR screenshot, paste with <strong>Ctrl+V</strong>, or
              scan live with your camera.
            </p>

            {qrFilePreview && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-border-warm bg-canvas p-2.5 text-xs">
                <div className="flex items-center gap-2.5 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrFilePreview.url}
                    alt={qrFilePreview.name}
                    className="h-11 w-11 shrink-0 rounded-xl border border-border-warm object-contain bg-white"
                  />
                  <div className="truncate">
                    <div className="truncate font-bold text-ink">
                      {qrFilePreview.name}
                    </div>
                    <div className="text-[11px] text-ink-muted">
                      QR image loaded for inspection
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setQrFilePreview(null)}
                  aria-label="Clear image preview"
                  className="rounded-lg p-1 text-ink-muted hover:bg-red-50 hover:text-red-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <textarea
              rows={3}
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="Paste upi://pay?pa=... or any https:// link from a QR code..."
              className="w-full rounded-2xl border border-border-warm bg-canvas p-3.5 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-indigo-brand focus:outline-none"
            />

            {cameraOpen && (
              <QrCameraSideScanner
                autoStart
                onClose={() => setCameraOpenSlug(null)}
                onDecoded={(decodedText) => {
                  setQrInput(decodedText);
                  setQrFilePreview(null);
                  setCameraOpenSlug(null);
                  void runLiveAnalysis({
                    source: "qr",
                    qrString: decodedText,
                    text: decodedText,
                  });
                }}
              />
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={analyzing || !qrInput.trim()}
                onClick={() => {
                  const target = qrInput.trim();
                  if (!target) return;
                  void runLiveAnalysis({
                    source: "qr",
                    qrString: target,
                    text: target,
                  });
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-brand px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-soft disabled:opacity-55"
              >
                <QrCode className="h-4 w-4 text-saffron-bright" />
                <span>
                  {analyzing
                    ? "Analyzing..."
                    : pickText(MODULE_WORKSPACE_COPY.qrSimulateBtn, language)}
                </span>
              </button>

              <label
                className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-indigo-brand/30 bg-canvas px-4 py-2.5 text-xs font-bold text-indigo-brand hover:bg-indigo-tint/40 ${
                  analyzing ? "pointer-events-none opacity-60" : ""
                }`}
              >
                <Upload className="h-4 w-4" />
                <span>Upload QR Screenshot</span>
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,image/*"
                  disabled={analyzing}
                  onChange={(e) => {
                    void handleSingleUpload(e.target.files, "qr");
                    e.target.value = "";
                  }}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                disabled={analyzing}
                onClick={() =>
                  setCameraOpenSlug((curr) => (curr === slug ? null : slug))
                }
                className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-colors ${
                  cameraOpen
                    ? "border-indigo-brand bg-indigo-tint text-indigo-brand"
                    : "border-border-warm bg-surface text-ink-secondary hover:bg-subtle hover:text-ink"
                }`}
              >
                <Camera className="h-4 w-4 text-saffron-brand" />
                <span>{cameraOpen ? "Hide Camera" : "Use Camera"}</span>
              </button>
            </div>
          </div>

          {/* Right Card: Dynamic QR & Link Breakdown */}
          <div className="flex flex-col justify-between space-y-4 rounded-3xl border border-border-warm bg-surface p-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold text-ink">
                  {pickText(MODULE_WORKSPACE_COPY.qrAnatomyTitle, language)}
                </h2>
                {qrTarget.kind !== "empty" && (
                  <span className="rounded-full bg-indigo-tint px-2.5 py-0.5 text-[11px] font-bold uppercase text-indigo-brand">
                    {qrTarget.kind === "upi" || upiFromAnalysisOrText
                      ? "UPI Payment URI"
                      : qrTarget.kind === "url"
                        ? "Website URL"
                        : "Decoded Payload"}
                  </span>
                )}
              </div>

              {upiFromAnalysisOrText ? (
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-canvas p-3">
                    <span className="text-ink-secondary">
                      {pickText(MODULE_WORKSPACE_COPY.qrPaLabel, language)}
                    </span>
                    <span className="truncate font-mono font-bold text-ink">
                      {upiFromAnalysisOrText.pa || "Not specified"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-canvas p-3">
                    <span className="text-ink-secondary">
                      {pickText(MODULE_WORKSPACE_COPY.qrPnLabel, language)}
                    </span>
                    <span className="truncate font-bold text-ink">
                      {upiFromAnalysisOrText.pn || "—"}
                    </span>
                  </div>
                  <div
                    className={`flex items-center justify-between gap-2 rounded-xl p-3 ${
                      lockedAmountNum > 0
                        ? "bg-red-50 text-red-900"
                        : "bg-emerald-50 text-emerald-950"
                    }`}
                  >
                    <span className="font-semibold">
                      {pickText(MODULE_WORKSPACE_COPY.qrAmLabel, language)}
                    </span>
                    <span className="font-mono font-extrabold">
                      {upiFromAnalysisOrText.am
                        ? `${upiFromAnalysisOrText.cu ?? "INR"} ${upiFromAnalysisOrText.am}`
                        : "Open (No locked debit)"}
                    </span>
                  </div>
                  {(upiFromAnalysisOrText.tn || upiFromAnalysisOrText.mc) && (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-canvas p-3 text-xs">
                      <span className="text-ink-secondary">Note / Code</span>
                      <span className="truncate font-semibold text-ink">
                        {[upiFromAnalysisOrText.tn, upiFromAnalysisOrText.mc]
                          .filter(Boolean)
                          .join(" • ")}
                      </span>
                    </div>
                  )}
                </div>
              ) : qrTarget.kind === "url" ? (
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-canvas p-3">
                    <span className="inline-flex items-center gap-1.5 text-ink-secondary">
                      <Globe className="h-4 w-4 text-indigo-brand" />
                      Destination Host
                    </span>
                    <span className="truncate font-mono font-bold text-ink">
                      {qrTarget.hostname}
                    </span>
                  </div>
                  <div
                    className={`flex items-center justify-between gap-2 rounded-xl p-3 ${
                      qrTarget.isHttps
                        ? "bg-emerald-50 text-emerald-950"
                        : "bg-amber-50 text-amber-950"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Lock className="h-4 w-4" />
                      Transport Security
                    </span>
                    <span className="font-bold">
                      {qrTarget.isHttps
                        ? "HTTPS Encrypted"
                        : "Unencrypted HTTP ⚠️"}
                    </span>
                  </div>
                  {qrTarget.isShortener && (
                    <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
                      <ShieldAlert className="h-4 w-4 shrink-0 text-saffron-brand" />
                      <span>
                        Shortened link detected — Stage 3 will unroll the final
                        redirect URL before scoring.
                      </span>
                    </div>
                  )}
                  <div className="rounded-xl bg-canvas p-3 text-xs">
                    <div className="mb-1 text-ink-muted">Full Target URL</div>
                    <div className="inline-flex items-start gap-1 break-all font-mono font-semibold text-ink">
                      <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-brand" />
                      <span>{qrTarget.raw}</span>
                    </div>
                  </div>
                </div>
              ) : qrTarget.kind === "text" ? (
                <div className="rounded-2xl border border-border-warm bg-canvas p-4 text-xs">
                  <div className="mb-1 font-bold uppercase text-ink-muted">
                    Decoded Text Payload
                  </div>
                  <p className="break-all font-mono text-ink">{qrTarget.raw}</p>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-warm bg-canvas px-5 py-10 text-center">
                  <QrCode className="mb-3 h-9 w-9 text-indigo-brand/45" />
                  <p className="text-sm font-bold text-ink">
                    Waiting for QR image, camera scan, or link
                  </p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-ink-secondary">
                    Upload or drop a QR screenshot, paste a link on the left, or
                    tap <strong>Use Camera</strong> to inspect payee details
                    before paying.
                  </p>
                </div>
              )}
            </div>

            {lockedAmountNum > 0 ? (
              <div className="rounded-2xl border border-red-300 bg-red-50 p-4 text-xs font-bold leading-relaxed text-red-900">
                ⚠️ Warning: Scanning this QR and entering your UPI PIN DEDUCTS ₹
                {upiFromAnalysisOrText?.am}! Never scan a QR to receive money or
                cashback.
              </div>
            ) : (
              <div className="rounded-2xl border border-saffron-brand/40 bg-saffron-tint/70 p-4 text-xs leading-relaxed text-amber-950">
                {pickText(MODULE_WORKSPACE_COPY.qrGoldenRule, language)}
              </div>
            )}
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
                placeholder="Enter 10-digit mobile or 140/1600 caller ID..."
                className="h-12 flex-1 rounded-xl border border-border-warm bg-canvas px-4 font-mono text-sm text-ink focus:border-indigo-brand focus:outline-none"
              />
              <button
                type="button"
                disabled={analyzing || !sampleInput.trim()}
                onClick={() => {
                  const num = sampleInput.trim();
                  if (!num) return;
                  void runLiveAnalysis({
                    source: "call",
                    phoneNumber: num,
                    text: `Incoming call check for number ${num}`,
                  });
                }}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-indigo-brand px-5 text-sm font-bold text-white hover:bg-indigo-soft disabled:opacity-55"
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
                  void handleSingleUpload(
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
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-indigo-tint px-3 py-1 text-xs font-bold text-indigo-brand">
                <Mail className="h-3.5 w-3.5" />
                <span>Google OAuth 2.0 • gmail.readonly (Upcoming)</span>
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
              disabled={analyzing}
              onClick={() => {
                setEmailSender("alert@sbi-kyc-verify-now.in");
                setEmailSubject(
                  "Urgent: Account frozen in 24 hours unless PAN KYC updated"
                );
                setSampleInput(
                  "Dear Customer, your netbanking PAN KYC expired today. Update immediately at http://sbi-kyc-verify-now.in or share OTP."
                );
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-border-warm bg-canvas px-3 py-1.5 text-xs font-bold text-ink-secondary hover:bg-subtle hover:text-ink"
            >
              <FlaskConical className="h-3.5 w-3.5 text-indigo-brand" />
              <span>Load Phishing Example</span>
            </button>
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
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-soft disabled:opacity-55"
          >
            <Sparkles className="h-4 w-4 text-saffron-bright" />
            <span>
              {analyzing
                ? "Scanning..."
                : pickText(MODULE_WORKSPACE_COPY.emailBtn, language)}
            </span>
          </button>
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
              No flagged alerts recorded from this tool yet. Run a live check
              above to verify!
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
