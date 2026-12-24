"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  FlaskConical,
  Lock,
  Mail,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Unplug,
} from "lucide-react";
import {
  type AnalyzePayload,
  useUnityVault,
} from "@/components/UnityVaultProvider";
import {
  MODULE_WORKSPACE_COPY,
  pickText,
  UI_COPY,
} from "@/data/translations";
import type { Language } from "@/types/unityvault";

interface GmailStatusData {
  connected: boolean;
  gmailAddress?: string;
  lastHistoryId?: string | null;
  watchExpiration?: string | null;
  lastScannedAt?: string | null;
  lastScanSummary?: {
    scannedCount?: number;
    skippedSafeCount?: number;
    alreadyCheckedCount?: number;
    flaggedCount?: number;
  } | null;
  oauthConfigured?: boolean;
  pubsubConfigured?: boolean;
  schemaPending?: boolean;
}

interface ScanBreakdownItem {
  gmailMessageId: string;
  subject: string;
  from: string;
  outcome:
    | "skipped_newsletter"
    | "analyzed_safe"
    | "flagged_threat"
    | "whitelist_safe";
  riskScore: number;
  threatId: string | null;
  title?: string;
}

export function EmailMonitoringPanel({
  language,
  analyzing,
  onRunAnalysis,
}: {
  language: Language;
  analyzing: boolean;
  onRunAnalysis: (payload: AnalyzePayload) => Promise<unknown>;
}) {
  const { openThreatDrawer, refreshWorkspace } = useUnityVault();

  const [gmailStatus, setGmailStatus] = useState<GmailStatusData | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [scanningInbox, setScanningInbox] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [watching, setWatching] = useState(false);
  const [callbackBanner, setCallbackBanner] = useState<string | null>(null);
  const [scanItems, setScanItems] = useState<ScanBreakdownItem[]>([]);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const scanAbortRef = useRef<AbortController | null>(null);

  // Manual phishing check form
  const [emailSender, setEmailSender] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [deepVerifyEmailIntel, setDeepVerifyEmailIntel] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/gmail/status", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as GmailStatusData;
        setGmailStatus(data);
      }
    } catch {
      // Ignore quietly
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/gmail/status", { cache: "no-store" });
        if (res.ok && active) {
          const data = (await res.json()) as GmailStatusData;
          setGmailStatus(data);
        }
      } catch {
        // Ignore quietly
      } finally {
        if (active) setStatusLoading(false);
      }

      if (typeof window !== "undefined" && active) {
        const params = new URLSearchParams(window.location.search);
        const g = params.get("gmail");
        if (g) {
          const map: Record<string, string> = {
            connected: "Gmail connected in read-only safe mode!",
            denied: "Google sign-in permission was cancelled.",
            missing_config:
              "Missing GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET in .env.local.",
            schema_pending:
              "Run supabase/migrations/006_phase6_calls_and_gmail.sql in Supabase SQL Editor first.",
            missing_refresh_token:
              "Google did not return a refresh token — revoke access in Google Account or retry Connect Gmail.",
          };
          setCallbackBanner(
            map[g] || `Gmail authorization status: ${g.replace(/_/g, " ")}`
          );
          params.delete("gmail");
          const cleanUrl = params.toString()
            ? `${window.location.pathname}?${params.toString()}`
            : window.location.pathname;
          window.history.replaceState({}, "", cleanUrl);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleStopScan = () => {
    scanAbortRef.current?.abort();
    scanAbortRef.current = null;
    setScanningInbox(false);
    setScanNotice("Scan stopped cleanly.");
  };

  const handleScanInbox = async (rescan = false) => {
    scanAbortRef.current?.abort();
    const controller = new AbortController();
    scanAbortRef.current = controller;

    setScanningInbox(true);
    setScanNotice(null);
    try {
      const res = await fetch("/api/gmail/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ maxMessages: 5, rescan }),
        signal: controller.signal,
      });
      const data = (await res.json()) as {
        scannedCount?: number;
        skippedSafeCount?: number;
        alreadyCheckedCount?: number;
        flaggedCount?: number;
        items?: ScanBreakdownItem[];
        error?: string;
      };
      if (!res.ok) {
        setScanNotice(data.error || "Failed to scan Gmail inbox.");
      } else {
        setScanItems(data.items ?? []);
        setScanNotice(
          `Checked top ${data.scannedCount ?? 0} inbox messages (${data.alreadyCheckedCount ?? 0} already verified) • ${data.skippedSafeCount ?? 0} safe/newsletters skipped • ${data.flaggedCount ?? 0} flagged.`
        );
        await loadStatus();
        if ((data.flaggedCount ?? 0) > 0) {
          await refreshWorkspace();
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setScanNotice("Scan stopped cleanly.");
      } else {
        setScanNotice("Network error scanning Gmail inbox.");
      }
    } finally {
      scanAbortRef.current = null;
      setScanningInbox(false);
    }
  };

  const handleEnableWatch = async () => {
    setWatching(true);
    setScanNotice(null);
    try {
      const res = await fetch("/api/gmail/watch", { method: "POST" });
      const data = (await res.json()) as {
        configured?: boolean;
        watchExpiration?: string;
        error?: string;
      };
      if (!res.ok) {
        setScanNotice(data.error || "Could not register Gmail Pub/Sub watch.");
      } else {
        setScanNotice(
          `Gmail Pub/Sub Watch active until ${
            data.watchExpiration
              ? new Date(data.watchExpiration).toLocaleDateString("en-IN")
              : "7 days"
          }.`
        );
        await loadStatus();
      }
    } catch {
      setScanNotice("Failed to enable watch().");
    } finally {
      setWatching(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setScanNotice(null);
    setScanItems([]);
    try {
      await fetch("/api/gmail/disconnect", { method: "POST" });
      await loadStatus();
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Connected Gmail Shield */}
      <section className="space-y-4 rounded-3xl border border-border-warm bg-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-saffron-tint px-3 py-1 text-xs font-extrabold text-indigo-brand">
              <Mail className="h-3.5 w-3.5 text-saffron-brand" />
              <span>
                {language === "hi"
                  ? "रीड-ओनली सुरक्षित Gmail सुरक्षा"
                  : language === "mr"
                    ? "रीड-ओन्ली सुरक्षित Gmail सुरक्षा"
                    : "Read-Only Gmail Guard"}
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-ink">
              {pickText(MODULE_WORKSPACE_COPY.emailTitle, language)}
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-ink-secondary sm:text-sm">
              {pickText(MODULE_WORKSPACE_COPY.emailDesc, language)}
            </p>
          </div>

          {!statusLoading && gmailStatus?.connected && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-900">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              <span>Connected: {gmailStatus.gmailAddress}</span>
            </span>
          )}
        </div>

        {callbackBanner && (
          <div className="rounded-2xl border border-indigo-200 bg-indigo-tint/60 px-4 py-2.5 text-xs font-semibold text-indigo-brand">
            {callbackBanner}
          </div>
        )}

        {gmailStatus?.schemaPending && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
            Run <code className="font-mono">supabase/migrations/006_phase6_calls_and_gmail.sql</code> in your Supabase SQL Editor to store encrypted Gmail connections and scan logs.
          </div>
        )}

        {statusLoading ? (
          <div className="rounded-2xl bg-canvas p-4 text-xs text-ink-muted">
            Checking Gmail shield connection status...
          </div>
        ) : gmailStatus?.connected ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-warm bg-canvas p-4 text-xs">
              <div className="space-y-1">
                <div className="font-bold text-ink">
                  Inbox Shield Active ({gmailStatus.gmailAddress})
                </div>
                <div className="text-ink-secondary">
                  {gmailStatus.lastScannedAt
                    ? `Last scanned ${new Date(
                        gmailStatus.lastScannedAt
                      ).toLocaleString("en-IN")} • Skipped safe/newsletters: ${
                        gmailStatus.lastScanSummary?.skippedSafeCount ?? 0
                      } • Flagged: ${
                        gmailStatus.lastScanSummary?.flaggedCount ?? 0
                      }`
                    : "Ready for your first inbox scan."}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={scanningInbox}
                  onClick={() => void handleScanInbox(false)}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-indigo-brand px-4 py-2 text-xs font-bold text-white hover:bg-indigo-soft disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 text-saffron-bright ${
                      scanningInbox ? "animate-spin" : ""
                    }`}
                  />
                  <span>
                    {scanningInbox
                      ? "Scanning Top 5..."
                      : "Scan Latest 5 Emails"}
                  </span>
                </button>

                {scanningInbox && (
                  <button
                    type="button"
                    onClick={handleStopScan}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>Stop Scan</span>
                  </button>
                )}

                {gmailStatus.pubsubConfigured && (
                  <button
                    type="button"
                    disabled={watching || scanningInbox}
                    onClick={() => void handleEnableWatch()}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-xs font-bold text-ink-secondary hover:bg-subtle hover:text-ink disabled:opacity-60"
                  >
                    <Radio className="h-3.5 w-3.5 text-saffron-brand" />
                    <span>
                      {gmailStatus.watchExpiration
                        ? "Renew Pub/Sub Watch"
                        : "Enable Auto-Watch"}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={disconnecting || scanningInbox}
                  onClick={() => void handleDisconnect()}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-60"
                >
                  <Unplug className="h-3.5 w-3.5" />
                  <span>{disconnecting ? "Removing..." : "Disconnect"}</span>
                </button>
              </div>
            </div>

            {scanNotice && (
              <div className="rounded-2xl border border-indigo-200 bg-indigo-tint/55 px-4 py-3 text-xs font-semibold text-indigo-brand">
                {scanNotice}
              </div>
            )}

            {scanItems.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                  Latest Scan Breakdown (Only Flagged Threats Are Saved)
                </div>
                <div className="space-y-1.5">
                  {scanItems.map((item) => (
                    <div
                      key={item.gmailMessageId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-warm bg-canvas px-4 py-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="truncate font-bold text-ink">
                          {item.subject}
                        </div>
                        <div className="truncate font-mono text-[11px] text-ink-muted">
                          {item.from}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {item.outcome === "flagged_threat" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 font-bold text-red-800">
                            <ShieldAlert className="h-3 w-3" />
                            Flagged • {item.riskScore}/100
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            {item.outcome === "skipped_newsletter"
                              ? "Newsletter / Safe"
                              : item.outcome === "whitelist_safe"
                                ? "Whitelisted"
                                : "Analyzed Safe"}
                          </span>
                        )}
                        {item.threatId && (
                          <button
                            type="button"
                            onClick={() => openThreatDrawer(item.threatId!)}
                            className="rounded-lg bg-indigo-brand px-2.5 py-1 font-bold text-white hover:bg-indigo-soft"
                          >
                            Inspect
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-200 bg-indigo-tint/45 p-5">
            <div className="space-y-1 text-xs text-indigo-brand">
              <div className="inline-flex items-center gap-1.5 font-bold">
                <Lock className="h-3.5 w-3.5" />
                <span>Privacy Shield Guarantee</span>
              </div>
              <p className="max-w-xl leading-relaxed opacity-90">
                Connecting Gmail stores an encrypted read-only token owned strictly by your profile. Ordinary marketing emails stay private locally; only phishing alerts reach your Family Circle.
              </p>
            </div>

            {gmailStatus?.oauthConfigured ? (
              <a
                href="/api/gmail/connect"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-brand px-5 py-2.5 text-sm font-bold text-white shadow-2xs hover:bg-indigo-soft"
              >
                <Mail className="h-4 w-4 text-saffron-bright" />
                <span>Connect Gmail Inbox</span>
              </a>
            ) : (
              <span className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950">
                Add GOOGLE_OAUTH_CLIENT_ID &amp; SECRET to enable OAuth
              </span>
            )}
          </div>
        )}
      </section>

      {/* Manual Email / Sender Phishing Analyzer */}
      <section className="space-y-4 rounded-3xl border border-border-warm bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-extrabold text-ink">
              Inspect Any Suspicious Email Manually
            </h3>
            <p className="text-xs text-ink-secondary">
              Checks brand spoofing, fake KYC/urgency scripts, DNS MX records, URLs, and phishing links.
            </p>
          </div>
          <button
            type="button"
            disabled={analyzing}
            onClick={() => {
              setEmailSender("SBI Security Desk <sbi.kyc.verify@gmail.com>");
              setEmailSubject(
                "Urgent: PAN KYC Expired — Account Frozen in 24 Hours"
              );
              setEmailBody(
                "Dear Customer, your netbanking PAN KYC expired today. Update immediately at http://sbi-kyc-verify-now.in or reply with OTP."
              );
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-border-warm bg-canvas px-3 py-1.5 text-xs font-bold text-ink-secondary hover:bg-subtle hover:text-ink"
          >
            <FlaskConical className="h-3.5 w-3.5 text-indigo-brand" />
            <span>{pickText(UI_COPY.examplesBtnLabel, language)}</span>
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
          value={emailBody}
          onChange={(e) => setEmailBody(e.target.value)}
          placeholder="Paste suspicious email body or phishing link here..."
          className="w-full rounded-2xl border border-border-warm bg-canvas p-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-indigo-brand focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-secondary">
            <input
              type="checkbox"
              checked={deepVerifyEmailIntel}
              onChange={(e) => setDeepVerifyEmailIntel(e.target.checked)}
              className="h-4 w-4 rounded border-border-warm text-indigo-brand"
            />
            <span>
              Run Abstract Email Reputation on unknown domain (cached, uses 1/100 free credit)
            </span>
          </label>

          <button
            type="button"
            disabled={analyzing || (!emailBody.trim() && !emailSubject.trim())}
            onClick={() =>
              void onRunAnalysis({
                source: "email",
                senderLabel: emailSender.trim() || undefined,
                subject: emailSubject.trim() || undefined,
                text: emailBody.trim(),
                allowExternalEmailIntel: deepVerifyEmailIntel,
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
        </div>
      </section>
    </div>
  );
}
