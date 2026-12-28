"use client";

import { useState } from "react";
import { Paperclip, ScanSearch, X } from "lucide-react";
import { AnalysisResultCard } from "@/components/AnalysisResultCard";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { pickText, SOURCE_LABELS } from "@/data/translations";
import { decodeQrFromImageFile } from "@/lib/qrImageDecode";
import type { AnalysisPipelineResult } from "@/lib/threat-engine/types";
import type { ThreatSource } from "@/types/unityvault";

export function LiveThreatScanner({ onClose }: { onClose: () => void }) {
  const { language, analyzeThreat } = useUnityVault();

  const [source, setSource] = useState<ThreatSource>("message");
  const [text, setText] = useState("");
  const [senderLabel, setSenderLabel] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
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
      saveSafeScan: selectedFiles.length > 0 || isQrString,
    });
    setSubmitting(false);
    if (res) {
      setResult(res);
    }
  };

  return (
    <section className="space-y-4 rounded-3xl border border-amber-300 bg-white p-5 shadow-md sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-indigo-brand">
            <ScanSearch className="h-5 w-5 text-saffron-brand" />
            <span>
              {language === "hi"
                ? "त्वरित सुरक्षा स्कैनर"
                : language === "mr"
                  ? "झटपट सुरक्षा स्कॅनर"
                  : "Quick Safety Scanner"}
            </span>
          </h2>
          <p className="text-xs text-ink-secondary">
            {language === "hi"
              ? "कोई भी संदेश, कॉल नंबर, UPI QR लिंक या स्क्रीनशॉट/PDF/ऑडियो जांचें — खतरनाक अलर्ट अपने आप सेव होंगे।"
              : language === "mr"
                ? "कोणताही मेसेज, नंबर, UPI QR लिंक किंवा स्क्रीनशॉट/PDF/ऑडिओ तपासा — धोकादायक अलर्ट आपोआप जतन होतील."
                : "Check any forwarded SMS, phone number, UPI QR link, screenshot, PDF notice, or call recording instantly."}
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

          <span className="text-[11px] font-semibold text-ink-muted">
            {language === "hi"
              ? "लिंक, नंबर, QR या फ़ाइल स्वतः पहचानी जाती है"
              : language === "mr"
                ? "लिंक, नंबर, QR किंवा फाइल आपोआप ओळखली जाते"
                : "Auto-detects links, numbers, QR & attachments"}
          </span>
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
                  e.target.value = "";
                  if (files.length > 1) {
                    setSelectedFiles([files[0]]);
                    setFileError(
                      `Quick Scanner supports 1 attachment per check. Attached "${files[0].name}" and skipped ${files.slice(1).map((f) => f.name).join(", ")}.`
                    );
                  } else {
                    setFileError(null);
                    setSelectedFiles(files);
                  }
                }}
                className="hidden"
              />
            </label>
            {selectedFiles.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedFiles([]);
                  setFileError(null);
                }}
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
        {fileError && (
          <p role="alert" className="text-xs font-semibold text-amber-900">
            {fileError}
          </p>
        )}
      </form>

      {result && <AnalysisResultCard result={result} />}
    </section>
  );
}
