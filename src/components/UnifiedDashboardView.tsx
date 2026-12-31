"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  Bell,
  Calendar,
  ChevronDown,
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
import { VaultMediaList } from "@/components/VaultMediaList";
import { PROTECTION_MODULES } from "@/data/mockThreats";
import {
  formatRelativeTime,
  pickText,
  PWA_INSTALL_COPY,
  SOURCE_LABELS,
  UI_COPY,
} from "@/data/translations";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import {
  isUnknownCallerRecord,
  UNKNOWN_PRIVATE_BADGE,
} from "@/lib/unknownCaller";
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

type VaultScopeFilter = "all" | "threats" | "private";

export function UnifiedDashboardView() {
  const {
    loading,
    schemaPending,
    vaultSchemaPending,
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
  const [vaultScope, setVaultScope] = useState<VaultScopeFilter>("all");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [showDateHistory, setShowDateHistory] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [enablingPush, setEnablingPush] = useState(false);
  const [setupStripDismissed, setSetupStripDismissed] = useState(false);
  const { canPrompt, isIosSafari, installBusy, promptInstall } = usePwaInstall();
  const pwaCopy = PWA_INSTALL_COPY[language];

  const monitoredMembers = members.filter(
    (m) => m.isSelf || (m.status === "active" && m.consentActive)
  );
  const isProtector = monitoredMembers.length > 1;

  const protectorsWatchingMe = members.filter(
    (m) => !m.isSelf && m.status === "active" && m.iShareWithThem
  );
  const isSharingOut = protectorsWatchingMe.length > 0;

  const effectiveSelectedId = isProtector ? selectedMemberId : "all";

  const memberFilteredThreats = threats.filter((item) => {
    if (effectiveSelectedId !== "all" && item.memberId !== effectiveSelectedId) {
      return false;
    }
    return true;
  });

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
    if (vaultScope === "threats" && item.isPrivate) return false;
    if (vaultScope === "private" && !item.isPrivate) return false;
    if (sourceFilter !== "all" && item.source !== sourceFilter) return false;
    if (onlyOpen && item.status !== "open") return false;
    if (selectedDate && getLocalDateKey(item.createdAt) !== selectedDate) {
      return false;
    }
    if (query.trim()) {
      const q = query.toLowerCase();
      const fileMatch = (item.attachments ?? []).some((a) =>
        a.fileName.toLowerCase().includes(q)
      );
      return (
        pickText(item.title, language).toLowerCase().includes(q) ||
        item.flaggedSnippet.toLowerCase().includes(q) ||
        item.memberName.toLowerCase().includes(q) ||
        fileMatch
      );
    }
    return true;
  });

  const stepCalendarDay = (deltaDays: number) => {
    if (deltaDays < 0) {
      if (!selectedDate) {
        setSelectedDate(latestActiveDate || yesterdayKey || todayKey);
        return;
      }
      const prevActive = activeDatesDesc.find((d) => d < selectedDate);
      const prevCal = shiftDateKey(selectedDate, -1);
      setSelectedDate(prevActive && prevActive > prevCal ? prevActive : prevCal);
      return;
    }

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
      (t) => t.source === source && t.status === "open" && !t.isPrivate
    ).length;

  const totalCountBySource = (source: ThreatSource) =>
    memberFilteredThreats.filter((t) => t.source === source).length;

  const formatModuleStatus = (
    source: ThreatSource,
    fallbackBadge: string
  ): string => {
    const open = openCountBySource(source);
    const total = totalCountBySource(source);
    if (open > 0) {
      return language === "hi"
        ? `${open} सक्रिय • ${total} कुल`
        : language === "mr"
          ? `${open} सक्रिय • ${total} एकूण`
          : `${open} Open • ${total} Saved`;
    }
    if (total > 0) {
      return language === "hi"
        ? `${total} जांचे • कोई खुला नहीं`
        : language === "mr"
          ? `${total} तपासले • प्रलंबित नाही`
          : `${total} Checked • None Open`;
    }
    return fallbackBadge;
  };

  const needsPushOptIn =
    !pushSchemaPending && pushSupported && !pushSubscribed;
  const needsInstallOptIn = canPrompt || isIosSafari;
  const showCompactSetupBar =
    Boolean(profile) &&
    !setupStripDismissed &&
    (needsPushOptIn || needsInstallOptIn || pushSchemaPending || vaultSchemaPending);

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
            Run{" "}
            <code className="rounded bg-subtle px-1.5 py-0.5 font-mono text-xs text-ink">
              supabase/migrations/001_phase2_schema.sql
            </code>{" "}
            in your Supabase SQL Editor, then click Retry.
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
    <div className="mx-auto max-w-6xl space-y-5 px-3 py-4 pb-24 sm:space-y-6 sm:px-6 sm:py-6 sm:pb-20">
      {/* Sunlit Golden-White Hero Card with Deep Violet Contrast Accents */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-200/90 bg-gradient-to-br from-white via-[#FFFDF6] to-saffron-tint/75 p-5 shadow-[0_14px_40px_-22px_rgba(36,20,71,0.22)] sm:p-7">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-saffron-brand via-saffron-bright to-indigo-brand"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-60 w-60 rounded-full bg-saffron-bright/15 blur-3xl"
        />

        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-brand/15 bg-indigo-brand px-3 py-1 text-xs font-bold text-white shadow-2xs">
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
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-white/90 px-3 py-1 text-xs font-semibold text-indigo-brand">
                <Lock className="h-3.5 w-3.5 text-saffron-brand" />
                <span>{pickText(UI_COPY.privacyBadge, language)}</span>
              </span>
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-indigo-brand sm:text-3xl">
              {isProtector
                ? pickText(UI_COPY.dashboardTitleFamily, language)
                : isSharingOut
                  ? pickText(
                      {
                        en: "Family-Protected Digital Shield",
                        hi: "परिवार-संरक्षित डिजिटल सुरक्षा कवच",
                        mr: "कुटुंब-संरक्षित डिजिटल सुरक्षा कवच",
                      },
                      language
                    )
                  : pickText(UI_COPY.dashboardTitleIndividual, language)}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
              {isProtector
                ? pickText(UI_COPY.dashboardSubFamily, language)
                : isSharingOut
                  ? pickText(
                      {
                        en: `Running in Family-Protected mode with ${protectorsWatchingMe
                          .map((p) => p.name)
                          .join(", ")}. Only flagged scams are shared — private chats and Safe Vault files stay hidden.`,
                        hi: `परिवार-संरक्षित मोड सक्रिय (${protectorsWatchingMe
                          .map((p) => p.name)
                          .join(", ")})। केवल फ्लैग किए गए अलर्ट साझा होते हैं — निजी चैट व सुरक्षित फ़ाइलें गुप्त रहती हैं।`,
                        mr: `कुटुंब-संरक्षित मोड सुरू आहे (${protectorsWatchingMe
                          .map((p) => p.name)
                          .join(", ")})। फक्त संशयास्पद अलर्ट शेअर होतात — खाजगी चॅट्स व सुरक्षित फाइल्स गुप्त राहतात.`,
                      },
                      language
                    )
                  : pickText(UI_COPY.dashboardSubIndividual, language)}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-stretch gap-3 sm:flex-row lg:flex-col lg:items-end">
            {protectorsWatchingMe.length > 0 && (
              <div className="rounded-2xl border border-amber-300 bg-white/95 px-4 py-3 shadow-xs sm:min-w-72">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-saffron-brand">
                    <Sparkles className="h-3.5 w-3.5" />
                    {pickText(UI_COPY.sharingBannerEyebrow, language)}
                  </span>
                  <Link
                    href="/family"
                    className="text-[11px] font-extrabold text-indigo-brand underline underline-offset-4 hover:text-saffron-brand"
                  >
                    {pickText(UI_COPY.manageLink, language)} →
                  </Link>
                </div>
                <div className="mt-1 text-sm font-extrabold text-indigo-brand">
                  {pickText(UI_COPY.sharingBannerTitle, language)}{" "}
                  <span className="text-saffron-brand">
                    {protectorsWatchingMe.map((p) => p.name).join(", ")}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-ink-secondary">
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

        {/* Linked Family Switcher Pills */}
        {isProtector && (
          <div className="relative mt-4 flex flex-wrap items-center gap-2 border-t border-amber-200/80 pt-3.5">
            <button
              type="button"
              onClick={() => setSelectedMemberId("all")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors ${
                effectiveSelectedId === "all"
                  ? "bg-indigo-brand text-white shadow-xs"
                  : "border border-border-warm bg-white text-indigo-brand hover:bg-subtle"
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
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors ${
                    active
                      ? "bg-saffron-brand text-white shadow-xs"
                      : "border border-border-warm bg-white text-ink hover:bg-subtle"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-extrabold ${
                      active
                        ? "bg-white text-saffron-brand"
                        : "bg-indigo-brand text-white"
                    }`}
                  >
                    {member.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span>{member.name}</span>
                  <span className="opacity-75">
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-amber-400 bg-white/80 px-3 py-2 text-xs font-bold text-indigo-brand transition-colors hover:bg-saffron-tint"
            >
              <UserPlus className="h-3.5 w-3.5 text-saffron-brand" />
              <span>{pickText(UI_COPY.addMemberLink, language)}</span>
            </Link>
          </div>
        )}
      </section>

      {scannerOpen && (
        <LiveThreatScanner onClose={() => setScannerOpen(false)} />
      )}

      {/* Single Compact Setup Bar (Never double-stacked!) */}
      {showCompactSetupBar && (
        <section className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-amber-200 bg-white px-4 py-2.5 text-xs shadow-2xs">
          <div className="flex flex-wrap items-center gap-3 text-ink-secondary">
            {vaultSchemaPending && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-brand">
                <Database className="h-3.5 w-3.5 text-saffron-brand" />
                Run <code className="font-mono">007_scan_vault_timeline.sql</code> in Supabase to store safe files &amp; PDFs privately.
              </span>
            )}
            {pushSchemaPending && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-900">
                <Bell className="h-3.5 w-3.5 text-saffron-brand" />
                Run <code className="font-mono">004_phase4_push_and_sos.sql</code> to enable OS pop-ups.
              </span>
            )}
            {needsPushOptIn && (
              <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                <Bell className="h-3.5 w-3.5 text-saffron-brand" />
                <strong>{pickText(UI_COPY.enablePopupsTitle, language)}</strong>{" "}
                {isIosSafari
                  ? pwaCopy.iosTip
                  : pwaCopy.bannerDesc}
              </span>
            )}
            {!needsPushOptIn && needsInstallOptIn && (
              <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                <Download className="h-3.5 w-3.5 text-saffron-brand" />
                <strong>{pwaCopy.bannerTitle}:</strong>{" "}
                {isIosSafari ? pwaCopy.iosTip : pwaCopy.bannerDesc}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {needsPushOptIn && (
              <button
                type="button"
                disabled={enablingPush}
                onClick={async () => {
                  setEnablingPush(true);
                  await enablePushAlerts();
                  setEnablingPush(false);
                }}
                className="rounded-xl bg-saffron-brand px-3 py-1.5 text-xs font-extrabold text-white hover:bg-saffron-bright hover:text-indigo-brand disabled:opacity-60"
              >
                {enablingPush
                  ? "..."
                  : pickText(UI_COPY.enablePopupsBtn, language)}
              </button>
            )}
            {canPrompt && (
              <button
                type="button"
                disabled={installBusy}
                onClick={() => void promptInstall()}
                className="rounded-xl bg-indigo-brand px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-soft disabled:opacity-60"
              >
                {installBusy ? pwaCopy.installingBtn : pwaCopy.installBtn}
              </button>
            )}
            <button
              type="button"
              onClick={() => setSetupStripDismissed(true)}
              aria-label="Dismiss"
              className="rounded-lg p-1 text-ink-muted hover:bg-subtle hover:text-indigo-brand"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* Four Crisp White & Golden-Violet Protection Tools */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-indigo-brand sm:text-xl">
          {pickText(UI_COPY.toolsHeading, language)}
        </h2>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {PROTECTION_MODULES.map((mod) => {
            const count = openCountBySource(mod.source);
            return (
              <Link
                key={mod.slug}
                href={`/tools/${mod.slug}`}
                className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-border-warm bg-white p-5 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-saffron-brand hover:shadow-md"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-saffron-bright via-saffron-brand to-indigo-brand opacity-75 transition-opacity group-hover:opacity-100"
                />
                <div>
                  <div className="flex items-start justify-between gap-2 pt-1">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-brand text-saffron-bright shadow-sm ring-2 ring-saffron-tint transition-transform group-hover:scale-105">
                      <SourceIcon source={mod.source} className="h-5 w-5" />
                    </span>
                    {count > 0 && (
                      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-red-600 px-2 text-xs font-extrabold text-white shadow-2xs">
                        {count}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-3.5 text-base font-extrabold text-indigo-brand">
                    {pickText(mod.title, language)}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    {pickText(mod.subtitle, language)}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between pt-1">
                  <span className="rounded-full border border-amber-200 bg-saffron-tint/80 px-2.5 py-0.5 text-[11px] font-extrabold text-indigo-brand">
                    {formatModuleStatus(
                      mod.source,
                      pickText(mod.badgeText, language)
                    )}
                  </span>
                  <ArrowRight className="h-4 w-4 text-saffron-brand transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Unified Security Timeline & Private Scan Vault */}
      <section className="space-y-3.5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-indigo-brand sm:text-xl">
              <span>{pickText(UI_COPY.feedHeading, language)}</span>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
                Live
              </span>
            </h2>

            {/* Scope Toggle: All | Flagged Threats | Private Safe Vault */}
            <div className="inline-flex rounded-xl border border-border-warm bg-white p-0.5 text-xs">
              {(
                [
                  { id: "all", label: pickText(UI_COPY.vaultAllFilter, language) },
                  {
                    id: "threats",
                    label: pickText(UI_COPY.vaultThreatsFilter, language),
                  },
                  {
                    id: "private",
                    label: pickText(UI_COPY.vaultPrivateFilter, language),
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setVaultScope(tab.id)}
                  className={`rounded-lg px-2.5 py-1 font-bold transition-colors ${
                    vaultScope === tab.id
                      ? "bg-saffron-brand text-white"
                      : "text-ink-secondary hover:text-indigo-brand"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-44">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-ink-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={pickText(UI_COPY.searchPlaceholder, language)}
                className="h-9 w-full rounded-xl border border-border-warm bg-white pr-3 pl-9 text-xs text-ink focus:border-saffron-brand focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setOnlyOpen((v) => !v)}
              className={`h-9 rounded-xl border px-3 text-xs font-bold transition-colors ${
                onlyOpen
                  ? "border-saffron-brand bg-saffron-tint text-indigo-brand"
                  : "border-border-warm bg-white text-ink-secondary hover:text-indigo-brand"
              }`}
            >
              {pickText(UI_COPY.openOnlyFilter, language)}
            </button>
          </div>
        </div>

        {/* Single Slim Filter Bar: Scrollable Sources + Compact Calendar Controls */}
        <div className="space-y-2 rounded-2xl border border-border-warm bg-white px-3.5 py-2.5 shadow-2xs sm:px-4">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0">
              {(["all", "message", "qr", "call", "email"] as const).map(
                (src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setSourceFilter(src)}
                    className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-bold transition-colors ${
                      sourceFilter === src
                        ? "bg-indigo-brand text-white"
                        : "border border-border-warm bg-canvas text-ink-secondary hover:text-indigo-brand"
                    }`}
                  >
                    {pickText(SOURCE_LABELS[src], language)}
                  </button>
                )
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setSelectedDate("")}
                className={`rounded-xl px-2.5 py-1 text-xs font-bold transition-colors ${
                  selectedDate === ""
                    ? "bg-indigo-brand text-white"
                    : "border border-border-warm bg-canvas text-ink-secondary hover:text-indigo-brand"
                }`}
              >
                {pickText(UI_COPY.allDatesLabel, language)} (
                {memberFilteredThreats.length})
              </button>

              <div className="inline-flex items-center rounded-xl border border-border-warm bg-canvas p-0.5">
                <button
                  type="button"
                  aria-label="Previous day"
                  onClick={() => stepCalendarDay(-1)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-secondary hover:bg-white hover:text-indigo-brand"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <label className="relative inline-flex cursor-pointer items-center gap-1.5 px-2 py-0.5 text-xs font-bold text-indigo-brand">
                  <Calendar className="h-3.5 w-3.5 text-saffron-brand" />
                  <span>
                    {selectedDate
                      ? formatCalendarBadge(
                          selectedDate,
                          todayKey,
                          yesterdayKey
                        )
                      : pickText(UI_COPY.pickDateLabel, language)}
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
                  disabled={
                    !selectedDate ||
                    (Boolean(todayKey) && selectedDate >= todayKey)
                  }
                  onClick={() => stepCalendarDay(1)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-secondary hover:bg-white hover:text-indigo-brand disabled:opacity-35"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {todayKey && (activeDateCounts.get(todayKey) ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayKey)}
                  className={`rounded-xl px-2.5 py-1 text-xs font-bold transition-colors ${
                    selectedDate === todayKey
                      ? "bg-saffron-brand text-white"
                      : "border border-amber-300 bg-saffron-tint/75 text-indigo-brand hover:bg-saffron-tint"
                  }`}
                >
                  {pickText(UI_COPY.todayLabel, language)} (
                  {activeDateCounts.get(todayKey) ?? 0})
                </button>
              )}

              {activeDatesDesc.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowDateHistory((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-bold transition-colors ${
                    showDateHistory
                      ? "border-saffron-brand bg-saffron-tint text-indigo-brand"
                      : "border-border-warm bg-canvas text-ink-secondary hover:text-indigo-brand"
                  }`}
                >
                  <span>{pickText(UI_COPY.activeDaysLabel, language).replace(/:$/, "")}</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform ${
                      showDateHistory ? "rotate-180" : ""
                    }`}
                  />
                </button>
              )}
            </div>
          </div>

          {showDateHistory && activeDatesDesc.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-border-warm/60 pt-2 text-[11px]">
              {activeDatesDesc.slice(0, 7).map((dk) => (
                <button
                  key={dk}
                  type="button"
                  onClick={() => {
                    setSelectedDate((curr) => (curr === dk ? "" : dk));
                    setShowDateHistory(false);
                  }}
                  className={`rounded-lg px-2.5 py-0.5 font-bold transition-colors ${
                    selectedDate === dk
                      ? "bg-indigo-brand text-white"
                      : "border border-border-warm bg-canvas text-ink-secondary hover:border-saffron-brand hover:text-indigo-brand"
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
          <div className="rounded-3xl border border-border-warm bg-white p-8 text-center text-sm text-ink-secondary">
            Loading timeline...
          </div>
        ) : visibleThreats.length === 0 ? (
          <div className="rounded-3xl border border-border-warm bg-white p-8 text-center shadow-2xs">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-saffron-tint text-indigo-brand">
              <ShieldCheck className="h-6 w-6 text-saffron-brand" />
            </span>
            {memberFilteredThreats.length > 0 ? (
              <>
                <h3 className="mt-3 text-base font-extrabold text-indigo-brand">
                  {selectedDate
                    ? `No items on ${formatCalendarBadge(selectedDate, todayKey, yesterdayKey)}`
                    : "No items match your active filters"}
                </h3>
                <p className="mx-auto mt-1 max-w-lg text-sm text-ink-secondary">
                  {memberFilteredThreats.length}{" "}
                  {memberFilteredThreats.length === 1 ? "item" : "items"} saved
                  across {activeDatesDesc.length}{" "}
                  {activeDatesDesc.length === 1 ? "date" : "dates"}.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate("");
                      setSourceFilter("all");
                      setVaultScope("all");
                      setOnlyOpen(false);
                      setQuery("");
                    }}
                    className="rounded-xl bg-indigo-brand px-4 py-2 text-xs font-bold text-white hover:bg-indigo-soft"
                  >
                    {pickText(UI_COPY.allDatesLabel, language)} (
                    {memberFilteredThreats.length})
                  </button>
                  {latestActiveDate && latestActiveDate !== selectedDate && (
                    <button
                      type="button"
                      onClick={() => setSelectedDate(latestActiveDate)}
                      className="rounded-xl border border-amber-300 bg-saffron-tint px-4 py-2 text-xs font-bold text-indigo-brand hover:bg-amber-200/70"
                    >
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
                <h3 className="mt-3 text-base font-extrabold text-indigo-brand">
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
            {visibleThreats.map((item) => {
              const isUnknown = isUnknownCallerRecord(item);
              return (
              <article
                key={item.id}
                onClick={() => openThreatDrawer(item.id)}
                className={`relative cursor-pointer overflow-hidden rounded-3xl border bg-white p-5 shadow-2xs transition-all hover:shadow-md ${
                  isUnknown
                    ? "border-slate-300 hover:border-slate-500"
                    : item.isPrivate
                      ? "border-emerald-200 hover:border-emerald-400"
                      : "border-border-warm hover:border-saffron-brand"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 w-1.5 ${
                    isUnknown
                      ? "bg-slate-400"
                      : item.isPrivate || item.riskScore < 20
                        ? "bg-emerald-500"
                        : item.riskScore >= 85
                          ? "bg-red-600"
                          : item.riskScore >= 65
                            ? "bg-orange-500"
                            : "bg-saffron-brand"
                  }`}
                />

                <div className="pl-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-subtle text-indigo-brand">
                        <SourceIcon source={item.source} className="h-4 w-4" />
                      </span>
                      <RiskBadge
                        level={item.riskLevel}
                        score={item.riskScore}
                        unknown={isUnknown}
                      />
                      {isUnknown ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                          <Lock className="h-3 w-3" />
                          <span>{pickText(UNKNOWN_PRIVATE_BADGE, language)}</span>
                        </span>
                      ) : item.isPrivate ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                          <Lock className="h-3 w-3" />
                          <span>
                            {pickText(UI_COPY.privateSafeBadge, language)}
                          </span>
                        </span>
                      ) : (
                        <StatusPill status={item.status} />
                      )}
                      {isProtector && !item.isPrivate && (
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

                  <h3 className="mt-2.5 text-base font-extrabold text-indigo-brand sm:text-lg">
                    {pickText(item.title, language)}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                    {pickText(item.explanation, language)}
                  </p>

                  {item.attachments && item.attachments.length > 0 && (
                    <div className="mt-3">
                      <VaultMediaList attachments={item.attachments} compact />
                    </div>
                  )}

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
                        title="Delete from timeline and Supabase vault permanently"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>
                          {deletingId === item.id ? "..." : "Delete"}
                        </span>
                      </button>
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-indigo-brand">
                        <span>{pickText(UI_COPY.inspectAction, language)}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-saffron-brand" />
                      </span>
                    </div>
                  </div>
                </div>
              </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
