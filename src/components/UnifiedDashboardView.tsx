"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Lock,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";
import { RiskBadge, SourceIcon, StatusPill } from "@/components/RiskBadge";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { PROTECTION_MODULES } from "@/data/mockThreats";
import { pickText, SOURCE_LABELS, UI_COPY } from "@/data/translations";
import type { ThreatSource } from "@/types/unityvault";

export function UnifiedDashboardView() {
  const {
    language,
    members,
    selectedMemberId,
    setSelectedMemberId,
    threats,
    openThreatDrawer,
    simulateIncomingScam,
  } = useUnityVault();

  const [sourceFilter, setSourceFilter] = useState<"all" | ThreatSource>("all");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [query, setQuery] = useState("");

  const activeLinkedMembers = members.filter(
    (m) => m.isSelf || m.consentActive
  );
  const hasFamilyLinked = activeLinkedMembers.length > 1;

  const memberFilteredThreats = threats.filter((item) => {
    const memberObj = members.find((m) => m.id === item.memberId);
    if (memberObj && !memberObj.isSelf && !memberObj.consentActive) {
      return false;
    }
    if (selectedMemberId !== "all" && item.memberId !== selectedMemberId) {
      return false;
    }
    return true;
  });

  const visibleThreats = memberFilteredThreats.filter((item) => {
    if (sourceFilter !== "all" && item.source !== sourceFilter) return false;
    if (onlyOpen && item.status !== "open") return false;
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

  const openCountBySource = (source: ThreatSource) =>
    memberFilteredThreats.filter(
      (t) => t.source === source && t.status === "open"
    ).length;

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 py-6 pb-20 sm:px-6">
      {/* Compact Unified Shield Header */}
      <section className="relative overflow-hidden rounded-3xl bg-indigo-brand p-6 text-white shadow-lg sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-saffron-brand/20 blur-2xl"
        />

        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-saffron-tint">
                <ShieldCheck className="h-3.5 w-3.5 text-saffron-bright" />
                <span>
                  {hasFamilyLinked
                    ? `${activeLinkedMembers.length} ${pickText(
                        UI_COPY.navFamily,
                        language
                      )}`
                    : members[0]?.name}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-indigo-100">
                <Lock className="h-3.5 w-3.5 text-saffron-bright" />
                <span>{pickText(UI_COPY.privacyBadge, language)}</span>
              </span>
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {hasFamilyLinked
                ? pickText(UI_COPY.dashboardTitleFamily, language)
                : pickText(UI_COPY.dashboardTitleIndividual, language)}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-indigo-100 sm:text-base">
              {hasFamilyLinked
                ? pickText(UI_COPY.dashboardSubFamily, language)
                : pickText(UI_COPY.dashboardSubIndividual, language)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => simulateIncomingScam()}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-start rounded-2xl bg-saffron-brand px-5 py-3 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-saffron-bright hover:text-indigo-brand lg:self-center"
          >
            <Zap className="h-4 w-4" />
            <span>{pickText(UI_COPY.testAlertBtn, language)}</span>
          </button>
        </div>

        {/* Family Member Name Switcher */}
        <div className="relative mt-5 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4">
          {hasFamilyLinked && (
            <button
              type="button"
              onClick={() => setSelectedMemberId("all")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                selectedMemberId === "all"
                  ? "bg-saffron-bright text-indigo-brand"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>{pickText(UI_COPY.allFamilyPill, language)}</span>
            </button>
          )}

          {activeLinkedMembers.map((member) => {
            const active =
              selectedMemberId === member.id ||
              (!hasFamilyLinked && member.isSelf);
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => setSelectedMemberId(member.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                  active
                    ? "bg-white text-indigo-brand shadow-xs"
                    : "bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                <span>{member.name}</span>
                <span className="opacity-70">
                  (
                  {member.isSelf
                    ? pickText(UI_COPY.youLabel, language)
                    : pickText(member.relation, language)}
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
      </section>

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
                className="group flex flex-col justify-between rounded-2xl border border-border-warm bg-surface p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-indigo-brand/45 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-brand text-white transition-colors group-hover:bg-indigo-soft">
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
          <h2 className="text-lg font-extrabold text-indigo-brand sm:text-xl">
            {pickText(UI_COPY.feedHeading, language)}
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

        {visibleThreats.length === 0 ? (
          <div className="rounded-3xl border border-border-warm bg-surface p-8 text-center text-sm text-ink-secondary">
            {pickText(UI_COPY.noAlertsFound, language)}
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
                    {hasFamilyLinked && (
                      <span className="rounded-full bg-indigo-tint px-2.5 py-1 text-xs font-bold text-indigo-brand">
                        {pickText(UI_COPY.forMemberPrefix, language)}{" "}
                        {item.memberName}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-ink-muted">
                    {pickText(item.detectedAtLabel, language)}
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
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-indigo-brand">
                    <span>{pickText(UI_COPY.inspectAction, language)}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
