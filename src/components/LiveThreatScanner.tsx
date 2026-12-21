"use client";

import { useState } from "react";
import { Paperclip, ScanSearch, X } from "lucide-react";
import { AnalysisResultCard } from "@/components/AnalysisResultCard";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { pickText, SOURCE_LABELS } from "@/data/translations";
import { decodeQrFromImageFile } from "@/lib/qrImageDecode";
import type { AnalysisPipelineResult } from "@/lib/threat-engine/types";
import type { ThreatSource } from "@/types/unityvault";

const QUICK_SCENARIOS: Array<{
  label: string;
  source: ThreatSource;
  text: string;
  phoneNumber?: string;
  qrString?: string;
}> = [
  {
    label: "Electricity Cut Scam",
    source: "message",
    text: "MSEDCL Alert: Electricity disconnected tonight 9:30 PM due to bill update. Call 9820400120 immediately or install update at http://msedcl-pay-verify.in",
  },
  {
    label: "UPI Cashback QR",
    source: "qr",
    qrString:
      "upi://pay?pa=cashback-claim77@okaxis&pn=Reward%20Claim%20Desk&am=4999.00&cu=INR",
    text: "Scan QR and enter PIN to claim ₹4,999 cashback",
  },
  {
    label: "Safe Chat (Stage 1 Local)",
    source: "message",
    text: "Reached home safely, eating dinner now.",
  },
];

export function LiveThreatScanner({ onClose }: { onClose: () => void }) {
  const { language, analyzeThreat } = useUnityVault();

  const [source, setSource] = useState<ThreatSource>("message");
  const [text, setText] = useState("");
  const [senderLabel, setSenderLabel] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<AnalysisPipelineResult | null>(null);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && selectedFiles.length === 0) return;

    setSubmitting(true);
    const trimmed = text.trim();
    let decodedFromImage: string | null = null;
    if (selectedFiles[0]?.type.startsWith("image/")) {
      decodedFromImage = await decodeQrFromImageFile(selectedFiles[0]);
    }
    const isPhoneOnly =
      source === "call" && /^[+\d\s-]{8,18}$/.test(trimmed);
    const isQrString =
      Boolean(decodedFromImage) ||
      trimmed.toLowerCase().includes("upi://") ||
      source === "qr";

    const res = await analyzeThreat({
      source,
      text: trimmed || decodedFromImage || "",
      senderLabel: senderLabel.trim() || undefined,
      phoneNumber: isPhoneOnly ? trimmed : undefined,
      qrString: decodedFromImage ?? (isQrString ? trimmed : undefined),
      files: selectedFiles,
    });
    setSubmitting(false);
    if (res) {
      setResult(res);
    }
  };

  return (
    <section className="space-y-4 rounded-3xl border border-indigo-brand/25 bg-surface p-5 shadow-md sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-indigo-brand">
            <ScanSearch className="h-5 w-5 text-saffron-brand" />
            <span>
              {language === "hi"
                ? "लाइव 5-चरणीय सुरक्षा स्कैनर"
                : language === "mr"
                  ? "थेट ५-टप्प्यांचा सुरक्षा स्कॅनर"
                  : "Live 5-Stage Threat Scanner"}
            </span>
          </h2>
          <p className="text-xs text-ink-secondary">
            {language === "hi"
              ? "कोई भी संदेश, कॉल नंबर, UPI QR लिंक या स्क्रीनशॉट/PDF/ऑडियो जांचें — खतरनाक अलर्ट अपने आप सेव होंगे।"
              : language === "mr"
                ? "कोणताही मेसेज, नंबर, UPI QR लिंक किंवा स्क्रीनशॉट/PDF/ऑडिओ तपासा — धोकादायक अलर्ट आपोआप जतन होतील."
                : "Test any SMS, WhatsApp text, phone number, UPI QR link, screenshot, PDF bill, or call audio clip through real rules, URL threat feeds, and Gemini Multimodal AI."}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-border-warm bg-canvas p-2 text-ink-secondary hover:text-ink"
          aria-label="Close scanner"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleAnalyze} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(["message", "qr", "call", "email"] as const).map((src) => (
              <button
                key={src}
                type="button"
                onClick={() => setSource(src)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                  source === src
                    ? "bg-indigo-brand text-white"
                    : "border border-border-warm bg-canvas text-ink-secondary hover:text-ink"
                }`}
              >
                {pickText(SOURCE_LABELS[src], language)}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_SCENARIOS.map((sc) => (
              <button
                key={sc.label}
                type="button"
                onClick={() => {
                  setSource(sc.source);
                  setText(sc.qrString ? `${sc.qrString}\n${sc.text}` : sc.text);
                  setSelectedFiles([]);
                }}
                className="rounded-lg border border-border-warm bg-subtle px-2.5 py-1 text-[11px] font-bold text-ink hover:bg-indigo-tint"
              >
                {sc.label}
              </button>
            ))}
          </div>
        </div>

        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste SMS / WhatsApp text, +91 caller number, upi://pay?... link, or email content..."
          className="w-full rounded-2xl border border-border-warm bg-canvas p-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-indigo-brand focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={senderLabel}
              onChange={(e) => setSenderLabel(e.target.value)}
              placeholder="Optional sender (e.g. VM-HDFCBK)"
              className="h-10 w-52 rounded-xl border border-border-warm bg-canvas px-3 text-xs text-ink placeholder:text-ink-muted focus:border-indigo-brand focus:outline-none"
            />
            <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border-warm bg-canvas px-3 text-xs font-bold text-indigo-brand hover:bg-indigo-tint/40">
              <Paperclip className="h-3.5 w-3.5" />
              <span>
                {selectedFiles.length > 0
                  ? `${selectedFiles.length} file (${selectedFiles[0].name})`
                  : "Attach Screenshot / PDF / Audio"}
              </span>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.pdf,.mp3,.wav,.m4a,.ogg,.webm,image/*,application/pdf,audio/*"
                onChange={(e) => {
                  const files = e.target.files ? Array.from(e.target.files) : [];
                  setSelectedFiles(files.slice(0, 1));
                }}
                className="hidden"
              />
            </label>
            {selectedFiles.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedFiles([])}
                className="text-xs font-bold text-red-700 hover:underline"
              >
                Clear file
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || (!text.trim() && selectedFiles.length === 0)}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-indigo-brand px-5 py-2 text-sm font-bold text-white hover:bg-indigo-soft disabled:opacity-55"
          >
            <ScanSearch className="h-4 w-4 text-saffron-bright" />
            <span>
              {submitting
                ? "Running 5 Stages..."
                : language === "hi"
                  ? "अभी जांचें"
                  : language === "mr"
                    ? "आत्ता तपासा"
                    : "Run Threat Analysis"}
            </span>
          </button>
        </div>
      </form>

      {result && <AnalysisResultCard result={result} />}
    </section>
  );
}
