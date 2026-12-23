"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Headset,
  Loader2,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { AnalysisResultCard } from "@/components/AnalysisResultCard";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { decodeQrFromImageFile } from "@/lib/qrImageDecode";
import { consumePendingShareFromIdb } from "@/lib/shareInboxClient";
import type { AnalysisPipelineResult } from "@/lib/threat-engine/types";
import type { ThreatSource } from "@/types/unityvault";

function ShareTargetRunner() {
  const searchParams = useSearchParams();
  const { loading, profile, analyzeThreat, openHelpline, language } =
    useUnityVault();

  const [statusText, setStatusText] = useState(
    "Receiving shared WhatsApp / phone content..."
  );
  const [sharedSummary, setSharedSummary] = useState<string>("");
  const [analyzing, setAnalyzing] = useState(true);
  const [result, setResult] = useState<AnalysisPipelineResult | null>(null);
  const [emptyShare, setEmptyShare] = useState(false);

  const startedRef = useRef(false);

  useEffect(() => {
    if (loading || !profile || startedRef.current) return;
    startedRef.current = true;

    (async () => {
      try {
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
          setEmptyShare(true);
          setAnalyzing(false);
          setStatusText(
            "No pending share payload found. Use WhatsApp Share → Dekh-Rekh on Android/Chrome or test from Message Guard."
          );
          return;
        }

        const firstImage = mediaFiles.find((f) => f.type.startsWith("image/"));
        let decodedQr: string | undefined;
        if (firstImage) {
          setStatusText("Checking image pixels for QR or scam clues...");
          const qr = await decodeQrFromImageFile(firstImage);
          if (qr) decodedQr = qr;
        }

        const inferredSource: ThreatSource =
          decodedQr || combinedText.toLowerCase().includes("upi://")
            ? "qr"
            : "message";

        setSharedSummary(
          [
            combinedText,
            rawFiles.length > 0
              ? `Attached: ${rawFiles.map((f) => f.name).join(", ")}`
              : "",
          ]
            .filter(Boolean)
            .join(" • ")
        );

        setStatusText("Running 5-Stage AI & URL Threat Engine...");
        const analysis = await analyzeThreat({
          source: inferredSource,
          text: combinedText || decodedQr || "",
          qrString: decodedQr,
          files: mediaFiles,
        });

        setAnalyzing(false);
        if (analysis) {
          setResult(analysis);
          setStatusText("Analysis complete — Safety Bot ready with full context.");
          openHelpline({
            threatId: analysis.threatId,
            portalSource: analysis.source,
            threatTitle: analysis.title[language] || analysis.title.en,
            threatSnippet: analysis.redactedSnippet,
            localizedFollowUps: analysis.followUpQuestions,
          });
        } else {
          setStatusText("Could not analyze shared item.");
        }
      } catch {
        setAnalyzing(false);
        setStatusText("Failed reading shared item.");
      }
    })();
  }, [analyzeThreat, language, loading, openHelpline, profile, searchParams]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 pb-20 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-sm font-bold text-ink-secondary hover:bg-subtle hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Shield</span>
        </Link>
      </div>

      <section className="rounded-3xl bg-indigo-brand p-6 text-white shadow-lg">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-saffron-brand text-white">
            <Share2 className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-xl font-extrabold sm:text-2xl">
              Shared Item Safety Check
            </h1>
            <p className="text-xs text-indigo-100 sm:text-sm">{statusText}</p>
          </div>
        </div>
        {sharedSummary && (
          <p className="mt-4 rounded-2xl bg-white/10 px-4 py-2.5 font-mono text-xs text-indigo-50">
            {sharedSummary.slice(0, 320)}
          </p>
        )}
      </section>

      {analyzing && (
        <div className="flex items-center justify-center gap-3 rounded-3xl border border-border-warm bg-surface p-8 text-sm font-bold text-indigo-brand">
          <Loader2 className="h-5 w-5 animate-spin text-saffron-brand" />
          <span>Inspecting shared content & syncing 4-portal memory...</span>
        </div>
      )}

      {emptyShare && (
        <div className="space-y-4 rounded-3xl border border-border-warm bg-surface p-7 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-saffron-brand" />
          <p className="text-sm font-semibold text-ink-secondary">
            When Dekh-Rekh is installed as a Chrome PWA (or Android TWA APK),
            sharing any WhatsApp photo, QR, PDF, or text to{" "}
            <strong className="text-indigo-brand">Dekh-Rekh</strong> opens right
            here automatically.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/tools/message-guard"
              className="rounded-xl bg-indigo-brand px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-soft"
            >
              Open Message Guard
            </Link>
            <Link
              href="/tools/qr-guard"
              className="rounded-xl border border-border-warm bg-canvas px-4 py-2.5 text-xs font-bold text-ink hover:bg-subtle"
            >
              Open QR Guard
            </Link>
          </div>
        </div>
      )}

      {result && (
        <div className="space-y-4">
          <AnalysisResultCard result={result} />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                openHelpline({
                  threatId: result.threatId,
                  portalSource: result.source,
                  threatTitle: result.title[language] || result.title.en,
                  threatSnippet: result.redactedSnippet,
                  localizedFollowUps: result.followUpQuestions,
                })
              }
              className="inline-flex items-center gap-2 rounded-xl bg-saffron-brand px-5 py-2.5 text-sm font-extrabold text-white hover:bg-saffron-bright hover:text-indigo-brand"
            >
              <Headset className="h-4 w-4" />
              <span>Re-Open Safety Bot With Context</span>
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
          Loading shared item...
        </div>
      }
    >
      <ShareTargetRunner />
    </Suspense>
  );
}
