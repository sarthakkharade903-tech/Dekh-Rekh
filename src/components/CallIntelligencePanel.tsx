"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Flag,
  FlaskConical,
  Mic,
  Pencil,
  Phone,
  PhoneCall,
  Plus,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { RiskBadge } from "@/components/RiskBadge";
import type { AnalyzePayload } from "@/components/UnityVaultProvider";
import { MODULE_WORKSPACE_COPY, pickText, UI_COPY } from "@/data/translations";
import { analyzePhoneFormatAndSeries } from "@/lib/phoneSeries";
import type { AnalysisPipelineResult } from "@/lib/threat-engine/types";
import { isUnknownCallerRecord } from "@/lib/unknownCaller";
import type { Language, RiskLevel, ScamNumberRecord } from "@/types/unityvault";

const TEST_CALL_SAMPLES = [
  {
    label: "Digital Arrest / TRAI Scam",
    number: "+91 81092 34904",
  },
  {
    label: "Fake Electricity Disconnection Caller",
    number: "+91 98204 00120",
  },
  {
    label: "TRAI 1600 Official Bank Service",
    number: "16004191234",
  },
  {
    label: "TRAI 140 Promotional Telemarketer",
    number: "+91 14088 12345",
  },
];

const SCAM_CATEGORIES = [
  "Digital Arrest / Police / TRAI Impersonation",
  "Fake Bank KYC / OTP / UPI Refund",
  "Fake Electricity Disconnection Threat",
  "Customs / FedEx Parcel Extortion",
  "Unsolicited Loan / Telemarketing Spam",
  "Demo / Custom Test Scam Number",
];

const RISK_LEVEL_OPTIONS: RiskLevel[] = ["critical", "high", "medium", "low"];

export function CallIntelligencePanel({
  language,
  analyzing,
  latestResult,
  onScrollToResult,
  onRunAnalysis,
}: {
  language: Language;
  analyzing: boolean;
  latestResult?: AnalysisPipelineResult | null;
  onScrollToResult?: () => void;
  onRunAnalysis: (payload: AnalyzePayload) => Promise<unknown>;
}) {
  const [phoneInput, setPhoneInput] = useState("");
  const [showSampleMenu, setShowSampleMenu] = useState(false);

  const [audioFile, setAudioFile] = useState<File | null>(null);
  const audioPreviewUrl = useMemo(
    () => (audioFile ? URL.createObjectURL(audioFile) : null),
    [audioFile]
  );

  useEffect(() => {
    return () => {
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    };
  }, [audioPreviewUrl]);

  const [directoryNumbers, setDirectoryNumbers] = useState<ScamNumberRecord[]>(
    []
  );
  const [loadingDirectory, setLoadingDirectory] = useState(true);

  const [showReportForm, setShowReportForm] = useState(false);
  const [reportPhoneInput, setReportPhoneInput] = useState("");
  const [reportCategory, setReportCategory] = useState(SCAM_CATEGORIES[0]);
  const [reportRiskLevel, setReportRiskLevel] = useState<RiskLevel>("critical");
  const [reportNotes, setReportNotes] = useState("");
  const [reporting, setReporting] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPhone, setEditPhone] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editRiskLevel, setEditRiskLevel] = useState<RiskLevel>("high");
  const [editNotes, setEditNotes] = useState("");
  const [editVerified, setEditVerified] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadDirectory = useCallback(async () => {
    try {
      const res = await fetch("/api/calls/report", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { numbers?: ScamNumberRecord[] };
        if (data.numbers) {
          setDirectoryNumbers(data.numbers);
        }
      }
    } catch {
      // Ignore network hiccup cleanly
    } finally {
      setLoadingDirectory(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/calls/report", { cache: "no-store" });
        if (res.ok && active) {
          const data = (await res.json()) as { numbers?: ScamNumberRecord[] };
          if (data.numbers && active) {
            setDirectoryNumbers(data.numbers);
          }
        }
      } catch {
        // Ignore network hiccup cleanly
      } finally {
        if (active) setLoadingDirectory(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const seriesInfo = analyzePhoneFormatAndSeries(phoneInput);

  const seriesToneStyle =
    seriesInfo.badgeTone === "danger"
      ? "border-red-300 bg-red-50 text-red-900"
      : seriesInfo.badgeTone === "warning"
        ? "border-amber-300 bg-amber-50 text-amber-950"
        : seriesInfo.badgeTone === "safe"
          ? "border-emerald-300 bg-emerald-50 text-emerald-950"
          : "border-border-warm bg-canvas text-ink";

  const openReportModalForm = (prefill?: string) => {
    const candidate = (prefill ?? phoneInput).trim();
    if (candidate) {
      setReportPhoneInput(candidate);
    }
    setReportFeedback(null);
    setShowReportForm(true);
  };

  const handleReportNumber = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetNumber = (reportPhoneInput || phoneInput).trim();
    if (!targetNumber || reporting) return;
    setReporting(true);
    setReportFeedback(null);
    try {
      const res = await fetch("/api/calls/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: targetNumber,
          category: reportCategory,
          riskLevel: reportRiskLevel,
          notes: reportNotes.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        incremented?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setReportFeedback(data.error || "Could not submit scam report.");
      } else {
        setReportFeedback(
          data.incremented
            ? "Existing fraud entry updated & synced to Android Call Shield."
            : "Number added to Fraud Caller Directory — paired Android phones will warn automatically."
        );
        setReportNotes("");
        setReportPhoneInput("");
        setShowReportForm(false);
        await loadDirectory();
      }
    } catch {
      setReportFeedback("Network error reporting number.");
    } finally {
      setReporting(false);
    }
  };

  const startEditing = (entry: ScamNumberRecord) => {
    setEditingId(entry.id);
    setEditPhone(entry.phoneNumber);
    setEditCategory(entry.category);
    setEditRiskLevel(entry.riskLevel);
    setEditNotes(entry.notes || "");
    setEditVerified(Boolean(entry.isVerifiedScam));
    setReportFeedback(null);
  };

  const handleSaveEdit = async (id: string) => {
    if (savingEdit || !editPhone.trim()) return;
    setSavingEdit(true);
    setReportFeedback(null);
    try {
      const res = await fetch("/api/calls/report", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          phoneNumber: editPhone.trim(),
          category: editCategory.trim() || SCAM_CATEGORIES[0],
          riskLevel: editRiskLevel,
          notes: editNotes.trim(),
          isVerifiedScam: editVerified,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setReportFeedback(data.error || "Could not update fraud entry.");
      } else {
        setEditingId(null);
        setReportFeedback("Updated Fraud Caller Directory entry.");
        await loadDirectory();
      }
    } catch {
      setReportFeedback("Network error updating entry.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteEntry = async (id: string) => {
    if (deletingId) return;
    setDeletingId(id);
    setReportFeedback(null);
    try {
      const res = await fetch(
        `/api/calls/report?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setReportFeedback(data.error || "Could not remove number.");
      } else {
        if (editingId === id) setEditingId(null);
        setReportFeedback("Removed number from Fraud Caller Directory.");
        await loadDirectory();
      }
    } catch {
      setReportFeedback("Network error removing entry.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Row 1: Number Reputation Scanner + Live TRAI Series Anatomy */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col justify-between space-y-4 rounded-3xl border border-border-warm bg-surface p-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-ink">
                {pickText(MODULE_WORKSPACE_COPY.callTitle, language)}
              </h2>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowSampleMenu((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-border-warm bg-canvas px-2.5 py-1 text-[11px] font-bold text-ink-secondary hover:bg-subtle hover:text-ink"
                >
                  <FlaskConical className="h-3 w-3 text-indigo-brand" />
                  <span>{pickText(UI_COPY.examplesBtnLabel, language)}</span>
                  <ChevronDown className="h-3 w-3" />
                </button>
                {showSampleMenu && (
                  <div className="absolute top-8 right-0 z-20 w-64 space-y-1 rounded-2xl border border-border-warm bg-surface p-2 shadow-xl">
                    {TEST_CALL_SAMPLES.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => {
                          setPhoneInput(s.number);
                          setShowSampleMenu(false);
                        }}
                        className="block w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-ink hover:bg-indigo-tint/50"
                      >
                        <div>{s.label}</div>
                        <div className="font-mono text-[11px] text-ink-muted">
                          {s.number}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value);
                  setReportFeedback(null);
                }}
                placeholder="Enter 10-digit mobile, +91, 140..., or 1600..."
                className="h-12 flex-1 rounded-xl border border-border-warm bg-canvas px-4 font-mono text-sm text-ink focus:border-indigo-brand focus:outline-none"
              />
              <button
                type="button"
                disabled={analyzing || !phoneInput.trim()}
                onClick={() => {
                  const num = phoneInput.trim();
                  if (!num) return;
                  void onRunAnalysis({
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
                    ? "Checking..."
                    : pickText(MODULE_WORKSPACE_COPY.callCheckBtn, language)}
                </span>
              </button>
            </div>

            {latestResult &&
              latestResult.source === "call" &&
              (() => {
                const isUnknown = isUnknownCallerRecord(latestResult);
                return (
                  <div
                    className={`space-y-1.5 rounded-2xl border p-3.5 text-xs ${
                      isUnknown
                        ? "border-slate-300 bg-slate-50 text-slate-900"
                        : latestResult.riskScore >= 65
                          ? "border-red-300 bg-red-50 text-red-950"
                          : latestResult.riskScore >= 35
                            ? "border-saffron-brand bg-saffron-tint/65 text-amber-950"
                            : "border-emerald-300 bg-emerald-50 text-emerald-950"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <RiskBadge
                          level={latestResult.riskLevel}
                          score={latestResult.riskScore}
                          unknown={isUnknown}
                        />
                        <span className="font-extrabold">
                          {pickText(latestResult.title, language)}
                        </span>
                      </div>
                      {onScrollToResult && (
                        <button
                          type="button"
                          onClick={onScrollToResult}
                          className="rounded-lg bg-white/80 px-2.5 py-1 text-[11px] font-bold text-indigo-brand hover:bg-white"
                        >
                          Full Report ↓
                        </button>
                      )}
                    </div>
                    <p className="line-clamp-2 opacity-90">
                      {pickText(latestResult.explanation, language)}
                    </p>
                  </div>
                );
              })()}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  if (showReportForm) {
                    setShowReportForm(false);
                  } else {
                    openReportModalForm();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
              >
                <Flag className="h-3.5 w-3.5" />
                <span>
                  {showReportForm ? "Hide Report Form" : "Report Scam Number"}
                </span>
              </button>
              <span className="text-[11px] font-medium text-ink-muted">
                Protects linked family Android phones automatically
              </span>
            </div>

            {showReportForm && (
              <form
                onSubmit={handleReportNumber}
                className="space-y-2.5 rounded-2xl border border-red-200 bg-red-50/70 p-3.5 text-xs"
              >
                <div className="font-bold text-red-950">
                  Add / Report Number to Live Fraud Directory
                </div>
                <input
                  type="tel"
                  required
                  value={reportPhoneInput}
                  onChange={(e) => setReportPhoneInput(e.target.value)}
                  placeholder="Phone number (e.g. +91 98765 43210)"
                  className="h-9 w-full rounded-xl border border-red-200 bg-surface px-3 font-mono text-ink focus:outline-none"
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <select
                    value={reportCategory}
                    onChange={(e) => setReportCategory(e.target.value)}
                    className="h-9 w-full rounded-xl border border-red-200 bg-surface px-2.5 font-medium text-ink focus:outline-none"
                  >
                    {SCAM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <select
                    value={reportRiskLevel}
                    onChange={(e) =>
                      setReportRiskLevel(e.target.value as RiskLevel)
                    }
                    className="h-9 w-full rounded-xl border border-red-200 bg-surface px-2.5 font-bold uppercase text-ink focus:outline-none"
                  >
                    {RISK_LEVEL_OPTIONS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        Risk: {lvl}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={reportNotes}
                  onChange={(e) => setReportNotes(e.target.value)}
                  placeholder="Optional note (e.g., demo test / threatened SIM cut)"
                  className="h-9 w-full rounded-xl border border-red-200 bg-surface px-3 text-ink focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={reporting || !reportPhoneInput.trim()}
                  className="rounded-xl bg-red-600 px-3.5 py-2 font-bold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {reporting ? "Saving..." : "Save to Fraud Caller Directory"}
                </button>
              </form>
            )}

            {reportFeedback && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-tint/60 px-3 py-2 text-xs font-semibold text-indigo-brand">
                {reportFeedback}
              </div>
            )}
          </div>

          <p className="text-xs leading-relaxed text-ink-secondary">
            {pickText(MODULE_WORKSPACE_COPY.callNote, language)}
          </p>
        </div>

        {/* Right Card: Live TRAI Telecom Series Decoder */}
        <div className="flex flex-col justify-between space-y-4 rounded-3xl border border-border-warm bg-surface p-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-ink">
                Live TRAI Series &amp; Caller Anatomy
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-tint px-2.5 py-0.5 text-[11px] font-bold text-indigo-brand">
                <Radio className="h-3 w-3 text-saffron-brand" />
                Instant Pre-Check
              </span>
            </div>

            <div className={`space-y-2 rounded-2xl border p-4 ${seriesToneStyle}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide">
                  {seriesInfo.badgeTone === "safe" ? (
                    <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  ) : seriesInfo.badgeTone === "danger" ? (
                    <ShieldAlert className="h-4 w-4 text-red-700" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-saffron-brand" />
                  )}
                  {seriesInfo.badgeLabel}
                </span>
                {seriesInfo.normalizedDisplay && (
                  <span className="font-mono text-xs font-bold">
                    {seriesInfo.normalizedDisplay}
                  </span>
                )}
              </div>
              <div className="text-sm font-extrabold">{seriesInfo.headline}</div>
              <p className="text-xs leading-relaxed opacity-90">
                {seriesInfo.guidance}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
            <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-900">
              <div className="font-extrabold">1600 Series</div>
              <div className="mt-0.5 opacity-80">RBI / Bank Service</div>
            </div>
            <div className="rounded-xl bg-amber-50 p-2.5 text-amber-950">
              <div className="font-extrabold">140 Series</div>
              <div className="mt-0.5 opacity-80">Promo / Marketing</div>
            </div>
            <div className="rounded-xl bg-red-50 p-2.5 text-red-900">
              <div className="font-extrabold">+91 Mobile Police?</div>
              <div className="mt-0.5 opacity-80">Likely Scam!</div>
            </div>
          </div>
        </div>
      </section>

      {/* Row 2: Recorded Call / Voice Note Analyzer + Editable Fraud Caller Directory */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col justify-between space-y-4 rounded-3xl border border-border-warm bg-surface p-6">
          <div className="space-y-3">
            <h2 className="text-lg font-extrabold text-ink">
              {pickText(MODULE_WORKSPACE_COPY.audioTitle, language)}
            </h2>
            <p className="text-xs leading-relaxed text-ink-secondary">
              {pickText(MODULE_WORKSPACE_COPY.audioDesc, language)}
            </p>

            {audioFile && audioPreviewUrl && (
              <div className="space-y-2 rounded-2xl border border-border-warm bg-canvas p-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-bold text-ink">
                    {audioFile.name}
                  </span>
                  <span className="shrink-0 text-ink-muted">
                    {(audioFile.size / 1024).toFixed(1)} KB
                  </span>
                </div>
                <audio controls src={audioPreviewUrl} className="w-full" />
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <label
              className={`inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-indigo-brand/30 bg-indigo-tint/50 px-4 py-2.5 text-xs font-bold text-indigo-brand hover:bg-indigo-tint ${
                analyzing ? "pointer-events-none opacity-60" : ""
              }`}
            >
              <Mic className="h-4 w-4" />
              <span>
                {audioFile
                  ? "Choose Another Clip"
                  : pickText(MODULE_WORKSPACE_COPY.audioBtn, language)}
              </span>
              <input
                type="file"
                accept=".mp3,.wav,.m4a,.ogg,.webm,audio/*"
                disabled={analyzing}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setAudioFile(file);
                  }
                  e.target.value = "";
                }}
                className="hidden"
              />
            </label>

            {audioFile && (
              <button
                type="button"
                disabled={analyzing}
                onClick={() =>
                  void onRunAnalysis({
                    source: "call",
                    phoneNumber: phoneInput.trim() || undefined,
                    text: "Listen carefully to this call recording or voice note. Extract quoted coercive phrases, check for Digital Arrest, CBI/TRAI impersonation, KYC/OTP pressure, or remote app installs.",
                    files: [audioFile],
                    saveSafeScan: true,
                  })
                }
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-brand px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-soft disabled:opacity-55"
              >
                <Sparkles className="h-4 w-4 text-saffron-bright" />
                <span>{analyzing ? "Listening..." : "Analyze Call Audio"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Editable Fraud Caller Directory */}
        <div className="space-y-3 rounded-3xl border border-border-warm bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-ink">
                {pickText(
                  {
                    en: "Reported Fraud Caller Directory",
                    hi: "रिपोर्ट किए गए फ़र्ज़ी कॉलर्स की सूची",
                    mr: "तक्रार केलेल्या फसव्या कॉलर्सची यादी",
                  },
                  language
                )}
              </h2>
              <p className="text-[11px] text-ink-muted">
                Shared across linked family shields — add/edit demo or real scam numbers anytime.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted">
                <PhoneCall className="h-3.5 w-3.5 text-saffron-brand" />
                {directoryNumbers.length} listed
              </span>
              <button
                type="button"
                onClick={() => openReportModalForm("")}
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-brand px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-soft"
              >
                <Plus className="h-3.5 w-3.5 text-saffron-bright" />
                <span>Add Number</span>
              </button>
            </div>
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {loadingDirectory ? (
              <div className="rounded-xl bg-canvas p-4 text-center text-xs text-ink-muted">
                Loading verified directory...
              </div>
            ) : directoryNumbers.length === 0 ? (
              <div className="rounded-xl bg-canvas p-4 text-center text-xs text-ink-muted">
                No fraud numbers logged yet. Click Add Number to add one.
              </div>
            ) : (
              directoryNumbers.map((entry) => {
                const isEditing = editingId === entry.id;
                if (isEditing) {
                  return (
                    <div
                      key={entry.id}
                      className="space-y-2 rounded-2xl border border-indigo-200 bg-indigo-tint/35 p-3 text-xs"
                    >
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          type="tel"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          placeholder="Phone number"
                          className="h-8 rounded-lg border border-border-warm bg-surface px-2.5 font-mono font-bold text-ink focus:outline-none"
                        />
                        <select
                          value={editRiskLevel}
                          onChange={(e) =>
                            setEditRiskLevel(e.target.value as RiskLevel)
                          }
                          className="h-8 rounded-lg border border-border-warm bg-surface px-2 font-bold uppercase text-ink focus:outline-none"
                        >
                          {RISK_LEVEL_OPTIONS.map((lvl) => (
                            <option key={lvl} value={lvl}>
                              {lvl}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        type="text"
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value)}
                        placeholder="Category"
                        className="h-8 w-full rounded-lg border border-border-warm bg-surface px-2.5 text-ink focus:outline-none"
                      />
                      <input
                        type="text"
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder="Notes"
                        className="h-8 w-full rounded-lg border border-border-warm bg-surface px-2.5 text-ink focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <label className="inline-flex items-center gap-1.5 font-semibold text-ink-secondary">
                          <input
                            type="checkbox"
                            checked={editVerified}
                            onChange={(e) => setEditVerified(e.target.checked)}
                          />
                          Verified Scam
                        </label>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={savingEdit}
                            onClick={() => void handleSaveEdit(entry.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>{savingEdit ? "Saving..." : "Save"}</span>
                          </button>
                          <button
                            type="button"
                            disabled={savingEdit}
                            onClick={() => setEditingId(null)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border-warm bg-surface px-2.5 py-1 font-bold text-ink-secondary hover:bg-subtle"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Cancel</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-border-warm bg-canvas px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-extrabold text-ink">
                          {entry.phoneNumber}
                        </span>
                        <RiskBadge level={entry.riskLevel} />
                        <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-bold text-ink-secondary">
                          {entry.reportCount} reports
                        </span>
                        {entry.isVerifiedScam && (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-800">
                            Verified
                          </span>
                        )}
                      </div>
                      <div className="truncate font-semibold text-ink-secondary">
                        {entry.category}
                      </div>
                      {entry.notes && (
                        <div className="truncate text-[11px] text-ink-muted">
                          {entry.notes}
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={analyzing}
                        onClick={() => {
                          setPhoneInput(entry.phoneNumber);
                          void onRunAnalysis({
                            source: "call",
                            phoneNumber: entry.phoneNumber,
                            text: `Incoming call check for number ${entry.phoneNumber}`,
                          });
                        }}
                        className="rounded-lg border border-indigo-brand/25 bg-surface px-2.5 py-1.5 font-bold text-indigo-brand hover:bg-indigo-tint/40"
                      >
                        Inspect
                      </button>
                      <button
                        type="button"
                        aria-label={`Edit ${entry.phoneNumber}`}
                        onClick={() => startEditing(entry)}
                        className="rounded-lg border border-border-warm bg-surface p-1.5 text-ink-secondary hover:bg-subtle hover:text-indigo-brand"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${entry.phoneNumber}`}
                        disabled={deletingId === entry.id}
                        onClick={() => void handleDeleteEntry(entry.id)}
                        className="rounded-lg border border-border-warm bg-surface p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
