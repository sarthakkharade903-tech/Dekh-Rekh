"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Headset,
  Loader2,
  Share2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { AnalysisResultCard } from "@/components/AnalysisResultCard";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { VaultMediaList } from "@/components/VaultMediaList";
import { UI_COPY, pickText } from "@/data/translations";
import { decodeQrFromImageFile } from "@/lib/qrImageDecode";
import { consumePendingShareFromIdb } from "@/lib/shareInboxClient";
import type { AnalysisPipelineResult } from "@/lib/threat-engine/types";
import type { ThreatEvent, ThreatSource } from "@/types/unityvault";

function threatEventToPipelineResult(t: ThreatEvent): AnalysisPipelineResult {
  return {
    decision: t.isPrivate ? "analyzed_safe" : "flagged_threat",
    savedToDatabase: true,
    threatId: t.id,
    isPrivate: t.isPrivate,
    cached: false,
    riskScore: t.riskScore,
    riskLevel: t.riskLevel,
    source: t.source,
    redactedSnippet: t.flaggedSnippet,
    aiContextSummary: t.aiContextSummary,
    vaultAttachments: t.attachments,
    title: t.title,
    scamCategory: t.scamCategory,
    ruleSignals: t.ruleSignals,
    explanation: t.explanation,
    recommendedActions: t.recommendedActions,
    followUpQuestions: {
      en: [
        `Summarize key details in "${t.title.en}" (${t.riskScore}/100)`,
        "What safe next step should I take with this item?",
        "Should I save this privately or share it with family?",
      ],
      hi: [
        `"${t.title.hi}" (${t.riskScore}/100) का मुख्य विवरण बताएं`,
        "इस आइटम पर मुझे आगे क्या सुरक्षित कदम उठाना चाहिए?",
        "क्या इसे निजी रखें या परिवार के साथ साझा करें?",
      ],
      mr: [
        `"${t.title.mr}" (${t.riskScore}/100) मधील मुख्य माहिती सांगा`,
        "यावर मी पुढे कोणते सुरक्षित पाऊल उचलावे?",
        "हे खाजगी ठेवावे की कुटुंबासोबत शेअर करावे?",
      ],
    },
    indicators: t.indicators,
    upiDetails: null,
    intelSummary: {
      providersChecked: ["vault-timeline"],
      maliciousUrlCount: 0,
      matchedScamNumber: null,
      urlChecks: [],
    },
    aiProvider: "gemini-3.5-flash-lite",
    stages: [
      {
        stage: 5,
        name: "Vault Timeline Record",
        status: t.isPrivate ? "passed" : "flagged",
        detail: t.isPrivate
          ? `Stored privately in your Vault (${t.riskScore}/100)`
          : `Saved to Family Timeline (${t.riskScore}/100)`,
      },
    ],
  };
}

function ShareTargetRunner() {
  const searchParams = useSearchParams();
  const {
    loading,
    profile,
    threats,
    analyzeThreat,
    openHelpline,
    refreshWorkspace,
    language,
  } = useUnityVault();

  const [statusText, setStatusText] = useState(
    "Checking shared content..."
  );
  const [sharedSummary, setSharedSummary] = useState<string>("");
  const [analyzing, setAnalyzing] = useState(true);
  const [result, setResult] = useState<AnalysisPipelineResult | null>(null);
  const [showManualDrop, setShowManualDrop] = useState(false);
  const [serverSafeSummary, setServerSafeSummary] = useState<{
    riskScore: number;
    title: string;
  } | null>(null);

  const MAX_QUICK_DROP_FILES = 3;
  const [manualText, setManualText] = useState("");
  const [manualFiles, setManualFiles] = useState<File[]>([]);
  const [fileLimitError, setFileLimitError] = useState<string | null>(null);

  const startedRef = useRef(false);

  const runAnalysisAndPresent = async (params: {
    text: string;
    files: File[];
  }) => {
    setAnalyzing(true);
    setShowManualDrop(false);
    setServerSafeSummary(null);

    const firstImage = params.files.find((f) => f.type.startsWith("image/"));
    let decodedQr: string | undefined;
    if (firstImage) {
      setStatusText("Checking image pixels for QR or scam clues...");
      const qr = await decodeQrFromImageFile(firstImage);
      if (qr) decodedQr = qr;
    }

    const inferredSource: ThreatSource =
      decodedQr || params.text.toLowerCase().includes("upi://")
        ? "qr"
        : "message";

    setSharedSummary(
      [
        params.text,
        params.files.length > 0
          ? `Attached: ${params.files.map((f) => f.name).join(", ")}`
          : "",
      ]
        .filter(Boolean)
        .join(" • ")
    );

    setStatusText("Running 5-Stage AI & Vault Inspection...");
    const analysis = await analyzeThreat({
      source: inferredSource,
      text: params.text || decodedQr || "",
      qrString: decodedQr,
      files: params.files,
      saveSafeScan: true,
    });

    setAnalyzing(false);
    if (analysis) {
      setResult(analysis);
      setStatusText(
        analysis.isPrivate
          ? "Inspection complete — saved privately to your Vault Timeline."
          : "Inspection complete — saved to your Family Timeline."
      );
    } else {
      setStatusText("Could not inspect item. Try again below.");
      setShowManualDrop(true);
    }
  };

  useEffect(() => {
    if (loading || !profile || startedRef.current) return;
    startedRef.current = true;

    (async () => {
      try {
        const threatIdParam = searchParams.get("threatId");
        const safeDecisionParam = searchParams.get("safeDecision");
        const droppedCount = Number.parseInt(
          searchParams.get("droppedCount") || "0",
          10
        );
        const droppedNames = searchParams.get("droppedNames")?.trim() || "";
        if (Number.isFinite(droppedCount) && droppedCount > 0) {
          setFileLimitError(
            `Maximum ${MAX_QUICK_DROP_FILES} attachments allowed per share. Processed the first ${MAX_QUICK_DROP_FILES} and skipped ${droppedCount} extra file(s)${
              droppedNames ? `: ${droppedNames}` : ""
            }. Share them separately if needed.`
          );
        }

        if (threatIdParam) {
          let found = threats.find((t) => t.id === threatIdParam);
          if (!found) {
            const wsRes = await fetch("/api/workspace", { cache: "no-store" });
            if (wsRes.ok) {
              const wsData = (await wsRes.json()) as {
                threats?: ThreatEvent[];
              };
              found = wsData.threats?.find((t) => t.id === threatIdParam);
            }
            void refreshWorkspace();
          }
          setAnalyzing(false);
          if (found) {
            const converted = threatEventToPipelineResult(found);
            setResult(converted);
            setStatusText(
              converted.isPrivate
                ? "Inspection complete — stored privately in your Vault Timeline."
                : "Inspection complete — saved to your Family Timeline."
            );
            return;
          }
        }

        if (safeDecisionParam) {
          setAnalyzing(false);
          const safeRisk = Number.parseInt(
            searchParams.get("safeRisk") || "0",
            10
          );
          const safeTitle =
            searchParams.get("safeTitle") || "Shared Item Cleared Safely";
          setServerSafeSummary({
            riskScore: Number.isFinite(safeRisk) ? safeRisk : 0,
            title: safeTitle,
          });
          setStatusText("Inspection complete — cleared safely.");
          return;
        }

        const idbPayload = await consumePendingShareFromIdb();
        const urlTitle = searchParams.get("title") || "";
        const urlText = searchParams.get("text") || "";
        const urlLink = searchParams.get("url") || "";

        const rawFiles = idbPayload?.files ?? [];
        const textSnippets: string[] = [];
        const mediaFiles: File[] = [];

        for (const f of rawFiles) {
          const isText =
            f.type.startsWith("text/") ||
            f.name.toLowerCase().endsWith(".txt");
          if (isText) {
            const rawText = await f.text().catch(() => "");
            if (rawText.trim()) {
              textSnippets.push(rawText.trim().slice(0, 6000));
            }
          } else {
            mediaFiles.push(f);
          }
        }

        const combinedText = [
          idbPayload?.title || urlTitle,
          idbPayload?.text || urlText,
          idbPayload?.url || urlLink,
          ...textSnippets,
        ]
          .filter(Boolean)
          .join("\n")
          .trim();

        if (!combinedText && mediaFiles.length === 0) {
          setAnalyzing(false);
          setShowManualDrop(true);
          setStatusText(
            "Drop any photo, PDF, audio, or forwarded message below — or share directly from your phone."
          );
          return;
        }

        await runAnalysisAndPresent({
          text: combinedText,
          files: mediaFiles,
        });
      } catch {
        setAnalyzing(false);
        setShowManualDrop(true);
        setStatusText("Ready to inspect any file or forwarded message below.");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, profile]);

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-3 py-4 pb-24 sm:px-6 sm:py-6 sm:pb-20">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-border-warm bg-white px-3.5 py-2 text-sm font-bold text-ink-secondary shadow-2xs hover:bg-subtle hover:text-indigo-brand"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{pickText(UI_COPY.backToShield, language)}</span>
        </Link>
      </div>

      {/* Sunlit Header */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-200 bg-gradient-to-br from-white via-[#FFFDF6] to-saffron-tint/70 p-6 shadow-sm">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-saffron-brand via-saffron-bright to-indigo-brand"
        />
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-brand text-saffron-bright shadow-sm ring-2 ring-saffron-tint">
            <Share2 className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-xl font-extrabold text-indigo-brand sm:text-2xl">
              Quick Drop &amp; Shared Check
            </h1>
            <p className="text-xs text-ink-secondary sm:text-sm">{statusText}</p>
          </div>
        </div>
        {sharedSummary && (
          <p className="mt-4 rounded-2xl border border-amber-200/80 bg-white/90 px-4 py-2.5 font-mono text-xs text-ink">
            {sharedSummary.slice(0, 320)}
          </p>
        )}
      </section>

      {fileLimitError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950"
        >
          <span>{fileLimitError}</span>
          <button
            type="button"
            onClick={() => setFileLimitError(null)}
            aria-label="Dismiss attachment error"
            className="shrink-0 rounded p-0.5 text-amber-800 hover:bg-amber-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {analyzing && (
        <div className="flex items-center justify-center gap-3 rounded-3xl border border-amber-200 bg-white p-8 text-sm font-bold text-indigo-brand">
          <Loader2 className="h-5 w-5 animate-spin text-saffron-brand" />
          <span>Inspecting &amp; saving securely to your Supabase Vault...</span>
        </div>
      )}

      {serverSafeSummary && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-emerald-300 bg-emerald-50 p-6 text-emerald-950">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-600" />
            <div>
              <div className="text-base font-extrabold">
                {serverSafeSummary.title} ({serverSafeSummary.riskScore}/100)
              </div>
              <div className="text-xs opacity-85">
                Cleared safely without flagging scam indicators.
              </div>
            </div>
          </div>
          <Link
            href="/"
            className="shrink-0 rounded-xl bg-indigo-brand px-4 py-2 text-xs font-bold text-white"
          >
            View Timeline
          </Link>
        </div>
      )}

      {/* Working Interactive Quick-Drop & Paste Analyzer (Zero Dead Demo Text!) */}
      {showManualDrop && !analyzing && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!manualText.trim() && manualFiles.length === 0) return;
            await runAnalysisAndPresent({
              text: manualText.trim(),
              files: manualFiles,
            });
          }}
          className="space-y-4 rounded-3xl border border-border-warm bg-white p-6 shadow-xs"
        >
          <textarea
            rows={4}
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder="Paste copied WhatsApp message, suspicious SMS, or payment link..."
            className="w-full rounded-2xl border border-border-warm bg-canvas p-4 text-sm text-ink placeholder:text-ink-muted focus:border-saffron-brand focus:outline-none"
          />

          {manualFiles.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {manualFiles.map((f, i) => (
                <div
                  key={`${f.name}-${i}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-subtle px-3 py-1.5 text-xs font-bold text-indigo-brand"
                >
                  <FileText className="h-3.5 w-3.5 text-saffron-brand" />
                  <span className="max-w-44 truncate">{f.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setManualFiles((prev) => prev.filter((_, idx) => idx !== i));
                      setFileLimitError(null);
                    }}
                    aria-label={`Remove ${f.name}`}
                    className="rounded p-0.5 text-ink-muted hover:text-red-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-border-warm bg-canvas px-4 py-2 text-xs font-bold text-indigo-brand hover:bg-subtle">
              <Upload className="h-4 w-4 text-saffron-brand" />
              <span>Attach Image / PDF / Audio ({manualFiles.length}/{MAX_QUICK_DROP_FILES})</span>
              <input
                type="file"
                multiple
                accept=".png,.jpg,.jpeg,.webp,.pdf,.mp3,.wav,.m4a,.ogg,.webm,image/*,application/pdf,audio/*"
                onChange={(e) => {
                  const arr = e.target.files ? Array.from(e.target.files) : [];
                  e.target.value = "";
                  if (arr.length === 0) return;

                  const remaining = MAX_QUICK_DROP_FILES - manualFiles.length;
                  if (remaining <= 0) {
                    setFileLimitError(
                      `Maximum ${MAX_QUICK_DROP_FILES} attachments allowed. Could not add: ${arr.map((f) => f.name).join(", ")}. Remove an existing attachment to add another.`
                    );
                    return;
                  }
                  if (arr.length > remaining) {
                    const accepted = arr.slice(0, remaining);
                    const skipped = arr.slice(remaining);
                    setManualFiles((prev) => [...prev, ...accepted]);
                    setFileLimitError(
                      `Maximum ${MAX_QUICK_DROP_FILES} attachments allowed. Existing files kept, added ${accepted.length}, and skipped: ${skipped.map((f) => f.name).join(", ")}.`
                    );
                    return;
                  }
                  setFileLimitError(null);
                  setManualFiles((prev) => [...prev, ...arr]);
                }}
                className="hidden"
              />
            </label>

            <button
              type="submit"
              disabled={!manualText.trim() && manualFiles.length === 0}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-saffron-brand px-5 py-2 text-sm font-extrabold text-white shadow-xs hover:bg-saffron-bright hover:text-indigo-brand disabled:opacity-55"
            >
              <Sparkles className="h-4 w-4" />
              <span>Check &amp; Save to Vault</span>
            </button>
          </div>
        </form>
      )}

      {result && (
        <div className="space-y-4">
          {result.vaultAttachments && result.vaultAttachments.length > 0 && (
            <div className="space-y-2 rounded-3xl border border-amber-200 bg-white p-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-brand">
                Stored File in Your Timeline Vault
              </div>
              <VaultMediaList attachments={result.vaultAttachments} />
            </div>
          )}

          <AnalysisResultCard result={result} />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/"
              className="rounded-xl border border-border-warm bg-white px-4 py-2.5 text-xs font-bold text-indigo-brand hover:bg-subtle"
            >
              View in Dashboard Timeline →
            </Link>
            <button
              type="button"
              onClick={() =>
                openHelpline({
                  threatId: result.threatId,
                  portalSource: result.source,
                  threatTitle: result.title[language] || result.title.en,
                  threatSnippet:
                    result.aiContextSummary || result.redactedSnippet,
                  preferredMode: "call",
                  localizedFollowUps: result.followUpQuestions,
                })
              }
              className="inline-flex items-center gap-2 rounded-xl bg-saffron-brand px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-saffron-bright hover:text-indigo-brand"
            >
              <Headset className="h-4 w-4" />
              <span>Ask Safety Bot With Full Context</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ShareTargetPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-12 text-sm font-semibold text-ink-secondary">
          Loading...
        </div>
      }
    >
      <ShareTargetRunner />
    </Suspense>
  );
}
