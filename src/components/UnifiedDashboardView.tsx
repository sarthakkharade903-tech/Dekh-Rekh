"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  Bell,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  Lock,
  RefreshCw,
  ScanSearch,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { LiveThreatScanner } from "@/components/LiveThreatScanner";
import { RiskBadge, SourceIcon, StatusPill } from "@/components/RiskBadge";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { PROTECTION_MODULES } from "@/data/mockThreats";
import {
  formatRelativeTime,
  pickText,
  PWA_INSTALL_COPY,
  SOURCE_LABELS,
  UI_COPY,
} from "@/data/translations";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import type { ThreatSource } from "@/types/unityvault";

function getLocalDateKey(dateInput: Date | string): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map((n) => Number.parseInt(n, 10));
  if (!y || !m || !d) return dateKey;
  return getLocalDateKey(new Date(y, m - 1, d + deltaDays));
}

function formatCalendarBadge(
  dateKey: string,
  todayKey: string,
  yesterdayKey: string
): string {
  const [y, m, d] = dateKey.split("-").map((n) => Number.parseInt(n, 10));
  if (!y || !m || !d) return dateKey;
  const formatted = new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  if (dateKey === todayKey) return `Today • ${formatted}`;
  if (dateKey === yesterdayKey) return `Yesterday • ${formatted}`;
  return formatted;
}

const subscribeNoop = () => () => {};
const getTodaySnapshot = () => getLocalDateKey(new Date());
const getServerTodaySnapshot = () => "";

export function UnifiedDashboardView() {
  const {
    loading,
    schemaPending,
    profile,
    language,
    members,
    selectedMemberId,
    setSelectedMemberId,
    threats,
    openThreatDrawer,
    deleteThreat,
    refreshWorkspace,
    pushSupported,
    pushSubscribed,
    pushSchemaPending,
    enablePushAlerts,
  } = useUnityVault();

  const todayKey = useSyncExternalStore(
    subscribeNoop,
    getTodaySnapshot,
    getServerTodaySnapshot
  );
  const yesterdayKey = todayKey ? shiftDateKey(todayKey, -1) : "";

  const [sourceFilter, setSourceFilter] = useState<"all" | ThreatSource>("all");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [enablingPush, setEnablingPush] = useState(false);
  const [pushBannerDismissed, setPushBannerDismissed] = useState(false);
  const [installBannerDismissed, setInstallBannerDismissed] = useState(false);
  const { canPrompt, isIosSafari, installBusy, promptInstall } = usePwaInstall();
  const pwaCopy = PWA_INSTALL_COPY[language];

  // Accounts THIS user can view/monitor (Self + anyone sharing alerts with user)
  const monitoredMembers = members.filter(
    (m) => m.isSelf || (m.status === "active" && m.consentActive)
  );
  const isProtector = monitoredMembers.length > 1;

  // Family protectors who receive THIS user's flagged threats
  const protectorsWatchingMe = members.filter(
    (m) => !m.isSelf && m.status === "active" && m.iShareWithThem
  );

  const effectiveSelectedId = isProtector ? selectedMemberId : "all";

  const memberFilteredThreats = threats.filter((item) => {
    if (effectiveSelectedId !== "all" && item.memberId !== effectiveSelectedId) {
      return false;
    }
    return true;
  });

  // Group alerts by local date (YYYY-MM-DD) so calendar shows real active days cleanly
  const activeDateCounts = new Map<string, number>();
  for (const item of memberFilteredThreats) {
    const dk = getLocalDateKey(item.createdAt);
    if (dk) {
      activeDateCounts.set(dk, (activeDateCounts.get(dk) ?? 0) + 1);
    }
  }
  const activeDatesDesc = Array.from(activeDateCounts.keys()).sort((a, b) =>
    b.localeCompare(a)
  );
  const latestActiveDate = activeDatesDesc[0] ?? "";

  const visibleThreats = memberFilteredThreats.filter((item) => {
    if (sourceFilter !== "all" && item.source !== sourceFilter) return false;
    if (onlyOpen && item.status !== "open") return false;
    if (selectedDate && getLocalDateKey(item.createdAt) !== selectedDate) {
      return false;
    }
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        pickText(item.title, language).toLowerCase().includes(q) ||
        item.flaggedSnippet.toLowerCase().includes(q) ||
        item.memberName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const stepCalendarDay = (deltaDays: number) => {
    if (deltaDays < 0) {
      if (!selectedDate) {
        // From All Dates, jump directly to latest day with alerts (or yesterday)
        setSelectedDate(latestActiveDate || yesterdayKey || todayKey);
        return;
      }
      const prevActive = activeDatesDesc.find((d) => d < selectedDate);
      const prevCal = shiftDateKey(selectedDate, -1);
      setSelectedDate(prevActive && prevActive > prevCal ? prevActive : prevCal);
      return;
    }

    // Never allow stepping forward past today into empty future days
    if (!selectedDate) return;
    const nextCal = shiftDateKey(selectedDate, 1);
    if (todayKey && nextCal > todayKey) {
      setSelectedDate(todayKey);
    } else {
      setSelectedDate(nextCal);
    }
  };

  const openCountBySource = (source: ThreatSource) =>
    memberFilteredThreats.filter(
      (t) => t.source === source && t.status === "open"
    ).length;

  if (schemaPending) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="rounded-3xl border-2 border-saffron-brand/50 bg-surface p-7 shadow-lg">
          <div className="flex items-center gap-3 text-indigo-brand">
            <Database className="h-7 w-7 text-saffron-brand" />
            <h1 className="text-xl font-extrabold">
              Supabase Database Migration Needed
            </h1>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
            Please run the latest SQL migration file (
            <code className="rounded bg-subtle px-1.5 py-0.5 font-mono text-xs text-ink">
              supabase/migrations/003_directional_family_links.sql
            </code>{" "}
            or{" "}
            <code className="rounded bg-subtle px-1.5 py-0.5 font-mono text-xs text-ink">
              001_phase2_schema.sql
            </code>
            ) in your Supabase SQL Editor, then click Retry.
          </p>
          <button
            type="button"
            onClick={() => void refreshWorkspace()}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-soft"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Retry Connection</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 py-6 pb-20 sm:px-6">
      {/* Premium Shield Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-brand via-indigo-brand to-indigo-soft p-6 text-white shadow-xl sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-saffron-brand/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full bg-white/5 blur-2xl"
        />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-saffron-tint backdrop-blur-xs">
                <ShieldCheck className="h-3.5 w-3.5 text-saffron-bright" />
                <span>
                  {loading
                    ? "..."
                    : isProtector
                      ? `${monitoredMembers.length} ${pickText(
                          UI_COPY.navFamily,
                          language
                        )}`
                      : profile?.fullName || profile?.email}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-indigo-100">
                <Lock className="h-3.5 w-3.5 text-saffron-bright" />
                <span>{pickText(UI_COPY.privacyBadge, language)}</span>
              </span>
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {isProtector
                ? pickText(UI_COPY.dashboardTitleFamily, language)
                : pickText(UI_COPY.dashboardTitleIndividual, language)}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-indigo-100 sm:text-base">
              {isProtector
                ? pickText(UI_COPY.dashboardSubFamily, language)
                : pickText(UI_COPY.dashboardSubIndividual, language)}
            </p>
          </div>

          {/* Right Side of Banner: Premium Protector Card (for Protected Member) + Test Alert */}
          <div className="flex shrink-0 flex-col items-stretch gap-3 sm:flex-row lg:flex-col lg:items-end">
            {protectorsWatchingMe.length > 0 && (
              <div className="rounded-2xl border border-saffron-bright/45 bg-gradient-to-br from-white/15 to-saffron-brand/15 px-4 py-3.5 shadow-lg backdrop-blur-md sm:min-w-72">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-saffron-bright">
                    <Sparkles className="h-3.5 w-3.5" />
                    {pickText(UI_COPY.sharingBannerEyebrow, language)}
                  </span>
                  <Link
                    href="/family"
                    className="text-[11px] font-bold text-white/90 underline underline-offset-4 hover:text-saffron-bright"
                  >
                    {pickText(UI_COPY.manageLink, language)} →
                  </Link>
                </div>
                <div className="mt-1.5 text-sm font-extrabold text-white">
                  {pickText(UI_COPY.sharingBannerTitle, language)}{" "}
                  <span className="text-saffron-bright">
                    {protectorsWatchingMe.map((p) => p.name).join(", ")}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-indigo-100">
                  {pickText(UI_COPY.sharingBannerSub, language)}
                </p>
              </div>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={() => setScannerOpen((v) => !v)}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-saffron-brand px-5 py-3 text-sm font-extrabold text-white shadow-md transition-all hover:bg-saffron-bright hover:text-indigo-brand disabled:opacity-60"
            >
              <ScanSearch className="h-4 w-4" />
              <span>{pickText(UI_COPY.testAlertBtn, language)}</span>
            </button>
          </div>
        </div>

        {/* Account Switcher — shown ONLY when monitoring linked family accounts (e.g., Son) */}
        {isProtector && (
          <div className="relative mt-5 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4">
            <button
              type="button"
              onClick={() => setSelectedMemberId("all")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                effectiveSelectedId === "all"
                  ? "bg-saffron-bright text-indigo-brand shadow-xs"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>{pickText(UI_COPY.allFamilyPill, language)}</span>
            </button>

            {monitoredMembers.map((member) => {
              const active = effectiveSelectedId === member.id;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setSelectedMemberId(member.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                    active
                      ? "bg-white text-indigo-brand shadow-xs"
                      : "bg-white/10 text-white hover:bg-white/20"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-extrabold ${
                      active
                        ? "bg-indigo-brand text-white"
                        : "bg-white/20 text-white"
                    }`}
                  >
                    {member.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span>{member.name}</span>
                  <span className="opacity-70">
                    (
                    {member.isSelf
                      ? pickText(UI_COPY.youLabel, language)
                      : member.relation}
                    )
                  </span>
                </button>
              );
            })}

            <Link
              href="/family"
              className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-white/35 px-3 py-2 text-xs font-semibold text-saffron-tint transition-colors hover:bg-white/10"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{pickText(UI_COPY.addMemberLink, language)}</span>
            </Link>
          </div>
        )}
      </section>

      {scannerOpen && (
        <LiveThreatScanner onClose={() => setScannerOpen(false)} />
      )}

      {/* One-Click Web Push Opt-In Banner (shown only while unsubscribed) */}
      {profile &&
        !pushBannerDismissed &&
        (pushSchemaPending || (pushSupported && !pushSubscribed)) && (
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-saffron-brand/40 bg-saffron-tint/60 px-4 py-3 text-xs">
            <div className="flex items-center gap-2.5 text-amber-950">
              <Bell className="h-4 w-4 shrink-0 text-saffron-brand" />
              <span>
                {pushSchemaPending ? (
                  <>
                    <strong>Phase 4 DB Setup Needed:</strong> Run{" "}
                    <code className="rounded bg-white/70 px-1 py-0.5 font-mono">
                      supabase/migrations/004_phase4_push_and_sos.sql
                    </code>{" "}
                    in Supabase SQL Editor to enable push pop-ups & live sync.
                  </>
                ) : (
                  <>
                    <strong>Turn on OS Scam Pop-Ups:</strong> Get instant
                    desktop/phone alerts when Medium–Critical threats or SOS
                    happen—even with this tab minimized.
                  </>
                )}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {!pushSchemaPending && (
                <button
                  type="button"
                  disabled={enablingPush}
                  onClick={async () => {
                    setEnablingPush(true);
                    await enablePushAlerts();
                    setEnablingPush(false);
                  }}
                  className="rounded-xl bg-indigo-brand px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-soft disabled:opacity-60"
                >
                  {enablingPush ? "Enabling..." : "Enable Scam Pop-Ups"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setPushBannerDismissed(true)}
                aria-label="Dismiss"
                className="rounded-lg p-1 text-amber-900 hover:bg-white/60"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        )}

      {/* One-Click Install App Prompt (Chrome / Edge / Android / iOS Safari) */}
      {profile &&
        !installBannerDismissed &&
        (canPrompt || isIosSafari) && (
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-brand/20 bg-indigo-tint/45 px-4 py-3 text-xs">
            <div className="flex items-center gap-2.5 text-indigo-brand">
              <Download className="h-4 w-4 shrink-0 text-indigo-brand" />
              <span>
                <strong>{pwaCopy.bannerTitle}:</strong>{" "}
                {isIosSafari ? pwaCopy.iosTip : pwaCopy.bannerDesc}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {canPrompt && (
                <button
                  type="button"
                  disabled={installBusy}
                  onClick={() => void promptInstall()}
                  className="rounded-xl bg-indigo-brand px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-soft disabled:opacity-60"
                >
                  {installBusy ? pwaCopy.installingBtn : pwaCopy.installBtn}
                </button>
              )}
              <button
                type="button"
                onClick={() => setInstallBannerDismissed(true)}
                aria-label="Dismiss"
                className="rounded-lg p-1 text-indigo-brand hover:bg-white/70"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        )}

      {/* Four Protection Tools */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-indigo-brand sm:text-xl">
          {pickText(UI_COPY.toolsHeading, language)}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PROTECTION_MODULES.map((mod) => {
            const count = openCountBySource(mod.source);
            return (
              <Link
                key={mod.slug}
                href={`/tools/${mod.slug}`}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-border-warm bg-surface p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-indigo-brand/45 hover:shadow-md"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-brand via-saffron-brand to-indigo-brand opacity-70 transition-opacity group-hover:opacity-100"
                />
                <div>
                  <div className="flex items-start justify-between gap-2 pt-1">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-brand text-white shadow-xs transition-colors group-hover:bg-indigo-soft">
                      <SourceIcon source={mod.source} className="h-5 w-5" />
                    </span>
                    {count > 0 && (
                      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-bold text-white">
                        {count}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-3.5 text-base font-extrabold text-ink">
                    {pickText(mod.title, language)}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    {pickText(mod.subtitle, language)}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between pt-1">
                  <span className="rounded-full bg-saffron-tint px-2.5 py-0.5 text-[11px] font-bold text-amber-950">
                    {pickText(mod.badgeText, language)}
                  </span>
                  <ArrowRight className="h-4 w-4 text-indigo-brand transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Unified Threat Alerts Timeline */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="flex items-center gap-2.5 text-lg font-extrabold text-indigo-brand sm:text-xl">
            <span>{pickText(UI_COPY.feedHeading, language)}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
              Live
            </span>
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1">
              {(["all", "message", "qr", "call", "email"] as const).map(
                (src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setSourceFilter(src)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                      sourceFilter === src
                        ? "bg-indigo-brand text-white"
                        : "border border-border-warm bg-surface text-ink-secondary hover:text-ink"
                    }`}
                  >
                    {pickText(SOURCE_LABELS[src], language)}
                  </button>
                )
              )}
            </div>

            <div className="relative flex-1 sm:w-44">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-ink-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={pickText(UI_COPY.searchPlaceholder, language)}
                className="h-9 w-full rounded-xl border border-border-warm bg-surface pr-3 pl-9 text-xs text-ink focus:border-indigo-brand focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setOnlyOpen((v) => !v)}
              className={`h-9 rounded-xl border px-3 text-xs font-bold transition-colors ${
                onlyOpen
                  ? "border-saffron-brand bg-saffron-tint text-amber-950"
                  : "border-border-warm bg-surface text-ink-secondary"
              }`}
            >
              {pickText(UI_COPY.openOnlyFilter, language)}
            </button>
          </div>
        </div>

        {/* Smart Day-Wise Calendar Filter Bar */}
        <div className="space-y-2.5 rounded-2xl border border-border-warm bg-surface px-4 py-3 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedDate("")}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                  selectedDate === ""
                    ? "bg-indigo-brand text-white"
                    : "border border-border-warm bg-canvas text-ink-secondary hover:text-ink"
                }`}
              >
                All Dates ({memberFilteredThreats.length})
              </button>

              <div className="inline-flex items-center rounded-xl border border-border-warm bg-canvas p-0.5">
                <button
                  type="button"
                  aria-label="Previous day"
                  onClick={() => stepCalendarDay(-1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface hover:text-indigo-brand"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <label className="relative inline-flex cursor-pointer items-center gap-2 px-2.5 py-1 text-xs font-bold text-indigo-brand hover:text-saffron-brand">
                  <Calendar className="h-3.5 w-3.5 text-saffron-brand" />
                  <span>
                    {selectedDate
                      ? formatCalendarBadge(
                          selectedDate,
                          todayKey,
                          yesterdayKey
                        )
                      : "Pick Any Date"}
                  </span>
                  <input
                    type="date"
                    max={todayKey || undefined}
                    value={selectedDate || todayKey}
                    onChange={(e) => {
                      if (e.target.value) setSelectedDate(e.target.value);
                    }}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    aria-label="Choose calendar date"
                  />
                </label>

                <button
                  type="button"
                  aria-label="Next day"
                  disabled={!selectedDate || (Boolean(todayKey) && selectedDate >= todayKey)}
                  onClick={() => stepCalendarDay(1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface hover:text-indigo-brand disabled:opacity-35"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {todayKey && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayKey)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                    selectedDate === todayKey
                      ? "bg-saffron-brand text-white"
                      : "border border-saffron-brand/40 bg-saffron-tint/60 text-amber-950 hover:bg-saffron-tint"
                  }`}
                >
                  Today ({activeDateCounts.get(todayKey) ?? 0})
                </button>
              )}
            </div>

            <span className="text-xs font-semibold text-ink-muted">
              Showing {visibleThreats.length}{" "}
              {visibleThreats.length === 1 ? "alert" : "alerts"}
              {selectedDate
                ? ` on ${formatCalendarBadge(selectedDate, todayKey, yesterdayKey)}`
                : " across all dates"}
            </span>
          </div>

          {activeDatesDesc.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-border-warm/60 pt-2 text-[11px]">
              <span className="font-bold text-ink-muted">Active Days:</span>
              {activeDatesDesc.slice(0, 5).map((dk) => (
                <button
                  key={dk}
                  type="button"
                  onClick={() =>
                    setSelectedDate((curr) => (curr === dk ? "" : dk))
                  }
                  className={`rounded-lg px-2.5 py-1 font-bold transition-colors ${
                    selectedDate === dk
                      ? "bg-indigo-brand text-white"
                      : "border border-border-warm bg-canvas text-ink-secondary hover:border-indigo-brand/35 hover:text-indigo-brand"
                  }`}
                >
                  {formatCalendarBadge(dk, todayKey, yesterdayKey)} (
                  {activeDateCounts.get(dk) ?? 0})
                </button>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <div className="rounded-3xl border border-border-warm bg-surface p-8 text-center text-sm text-ink-secondary">
            Loading alerts...
          </div>
        ) : visibleThreats.length === 0 ? (
          <div className="rounded-3xl border border-border-warm bg-surface p-8 text-center shadow-xs">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-tint text-indigo-brand">
              <ShieldCheck className="h-6 w-6 text-saffron-brand" />
            </span>
            {memberFilteredThreats.length > 0 ? (
              <>
                <h3 className="mt-3 text-base font-extrabold text-ink">
                  {selectedDate
                    ? `No threats on ${formatCalendarBadge(selectedDate, todayKey, yesterdayKey)}`
                    : "No alerts match your current filters"}
                </h3>
                <p className="mx-auto mt-1 max-w-lg text-sm text-ink-secondary">
                  {memberFilteredThreats.length}{" "}
                  {memberFilteredThreats.length === 1 ? "alert is" : "alerts are"}{" "}
                  recorded across {activeDatesDesc.length}{" "}
                  {activeDatesDesc.length === 1 ? "date" : "dates"} — monitoring
                  is active.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate("");
                      setSourceFilter("all");
                      setOnlyOpen(false);
                      setQuery("");
                    }}
                    className="rounded-xl bg-indigo-brand px-4 py-2 text-xs font-bold text-white hover:bg-indigo-soft"
                  >
                    Show All Dates ({memberFilteredThreats.length})
                  </button>
                  {latestActiveDate && latestActiveDate !== selectedDate && (
                    <button
                      type="button"
                      onClick={() => setSelectedDate(latestActiveDate)}
                      className="rounded-xl border border-saffron-brand/40 bg-saffron-tint px-4 py-2 text-xs font-bold text-amber-950 hover:bg-amber-200/70"
                    >
                      Jump to{" "}
                      {formatCalendarBadge(
                        latestActiveDate,
                        todayKey,
                        yesterdayKey
                      )}{" "}
                      ({activeDateCounts.get(latestActiveDate) ?? 0})
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <h3 className="mt-3 text-base font-extrabold text-ink">
                  {pickText(UI_COPY.allClearTitle, language)}
                </h3>
                <p className="mx-auto mt-1 max-w-lg text-sm text-ink-secondary">
                  {pickText(UI_COPY.noAlertsFound, language)}
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {visibleThreats.map((item) => (
              <article
                key={item.id}
                onClick={() => openThreatDrawer(item.id)}
                className="cursor-pointer rounded-3xl border border-border-warm bg-surface p-5 shadow-xs transition-all hover:border-indigo-brand/45 hover:shadow-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-subtle text-indigo-brand">
                      <SourceIcon source={item.source} className="h-4 w-4" />
                    </span>
                    <RiskBadge level={item.riskLevel} score={item.riskScore} />
                    <StatusPill status={item.status} />
                    {isProtector && (
                      <span className="rounded-full bg-indigo-tint px-2.5 py-1 text-xs font-bold text-indigo-brand">
                        {pickText(UI_COPY.forMemberPrefix, language)}{" "}
                        {item.memberName}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-ink-muted">
                    {formatRelativeTime(item.createdAt, language)}
                  </span>
                </div>

                <h3 className="mt-3 text-base font-extrabold text-ink sm:text-lg">
                  {pickText(item.title, language)}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                  {pickText(item.explanation, language)}
                </p>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-border-warm pt-3">
                  <span className="text-xs font-medium text-ink-muted">
                    {item.ruleSignals.length}{" "}
                    {pickText(UI_COPY.signalsCountSuffix, language)} •{" "}
                    {pickText(item.scamCategory, language)}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={async (e) => {
                        e.stopPropagation();
                        setDeletingId(item.id);
                        await deleteThreat(item.id);
                        setDeletingId(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/80 px-2.5 py-1 text-xs font-bold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-55"
                      title="Delete alert permanently"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>
                        {deletingId === item.id ? "Deleting..." : "Delete"}
                      </span>
                    </button>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-indigo-brand">
                      <span>{pickText(UI_COPY.inspectAction, language)}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
