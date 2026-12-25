"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Headset,
  Settings,
  Shield,
  Users,
} from "lucide-react";
import { ShieldBrand } from "@/components/ShieldBrand";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { LANGUAGE_LABELS, pickText, UI_COPY } from "@/data/translations";
import type { Language } from "@/types/unityvault";

const LANGUAGES: Language[] = ["en", "hi", "mr"];

export function TopNav() {
  const pathname = usePathname();
  const {
    language,
    setLanguage,
    members,
    pendingIncoming,
    threats,
    openHelpline,
  } = useUnityVault();

  const isAuthPage =
    pathname.startsWith("/login") || pathname.startsWith("/signup");
  const isPrivacyPage = pathname.startsWith("/privacy");
  const hideAppChrome = isAuthPage || isPrivacyPage;

  const openAlertsCount = threats.filter(
    (t) => t.status === "open" && !t.isPrivate
  ).length;
  const linkedCount = members.filter(
    (m) => !m.isSelf && m.status === "active"
  ).length;
  const familyBadge = pendingIncoming.length || linkedCount;

  const isShieldActive = pathname === "/" || pathname.startsWith("/share-target");
  const isFamilyActive = pathname.startsWith("/family");
  const isSettingsActive = pathname.startsWith("/settings");

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border-warm bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
          <div className="flex items-center gap-5">
            <ShieldBrand href={isAuthPage ? "/login" : "/"} />

            {!hideAppChrome && (
              <nav
                aria-label="Primary"
                className="hidden items-center gap-1.5 sm:flex"
              >
                <Link
                  href="/"
                  className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-bold transition-colors ${
                    isShieldActive
                      ? "bg-indigo-brand text-white shadow-xs"
                      : "text-ink-secondary hover:bg-subtle hover:text-indigo-brand"
                  }`}
                >
                  <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{pickText(UI_COPY.navShield, language)}</span>
                  {openAlertsCount > 0 && (
                    <span
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-extrabold ${
                        isShieldActive
                          ? "bg-saffron-bright text-indigo-brand"
                          : "bg-saffron-tint text-amber-950"
                      }`}
                    >
                      {openAlertsCount}
                    </span>
                  )}
                </Link>

                <Link
                  href="/family"
                  className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-bold transition-colors ${
                    isFamilyActive
                      ? "bg-indigo-brand text-white shadow-xs"
                      : "text-ink-secondary hover:bg-subtle hover:text-indigo-brand"
                  }`}
                >
                  <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{pickText(UI_COPY.navFamily, language)}</span>
                  {familyBadge > 0 && (
                    <span
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-extrabold ${
                        pendingIncoming.length > 0
                          ? "bg-saffron-brand text-white"
                          : isFamilyActive
                            ? "bg-white/20 text-white"
                            : "bg-saffron-tint text-indigo-brand"
                      }`}
                    >
                      {pendingIncoming.length > 0
                        ? `${pendingIncoming.length}!`
                        : `+${linkedCount}`}
                    </span>
                  )}
                </Link>

                <Link
                  href="/settings"
                  className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-bold transition-colors ${
                    isSettingsActive
                      ? "bg-indigo-brand text-white shadow-xs"
                      : "text-ink-secondary hover:bg-subtle hover:text-indigo-brand"
                  }`}
                >
                  <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{pickText(UI_COPY.navSettings, language)}</span>
                </Link>
              </nav>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Compact Sunlit Language Toggle */}
            <div
              role="group"
              aria-label="Language"
              className="inline-flex rounded-xl border border-amber-200 bg-subtle p-0.5 sm:p-1"
            >
              {LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-extrabold transition-colors sm:px-2.5 sm:text-xs ${
                    language === lang
                      ? "bg-saffron-brand text-white shadow-xs"
                      : "text-ink-secondary hover:text-indigo-brand"
                  }`}
                >
                  {LANGUAGE_LABELS[lang].short}
                </button>
              ))}
            </div>

            {!hideAppChrome && (
              <>
                <button
                  type="button"
                  onClick={() => openHelpline()}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-300 bg-saffron-tint px-2.5 text-xs font-extrabold text-indigo-brand shadow-2xs transition-colors hover:bg-amber-200/80 sm:px-3"
                >
                  <Headset
                    className="h-4 w-4 shrink-0 text-saffron-brand"
                    aria-hidden="true"
                  />
                  <span className="hidden md:inline">
                    {pickText(UI_COPY.safetyBotBtn, language)}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Native-Style Fixed Bottom App Bar on Mobile (Thumb-Friendly) */}
      {!hideAppChrome && (
        <nav
          aria-label="Mobile Navigation"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-border-warm bg-white/95 px-2 py-1.5 shadow-[0_-8px_24px_-16px_rgba(36,20,71,0.2)] backdrop-blur-md sm:hidden"
        >
          <Link
            href="/"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-bold transition-colors ${
              isShieldActive
                ? "bg-saffron-tint text-indigo-brand"
                : "text-ink-secondary"
            }`}
          >
            <span className="relative">
              <Shield className="h-4 w-4" aria-hidden="true" />
              {openAlertsCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-saffron-brand px-1 text-[9px] font-extrabold text-white">
                  {openAlertsCount}
                </span>
              )}
            </span>
            <span>{pickText(UI_COPY.navShield, language)}</span>
          </Link>

          <Link
            href="/family"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-bold transition-colors ${
              isFamilyActive
                ? "bg-saffron-tint text-indigo-brand"
                : "text-ink-secondary"
            }`}
          >
            <span className="relative">
              <Users className="h-4 w-4" aria-hidden="true" />
              {pendingIncoming.length > 0 && (
                <span className="absolute -top-1 -right-2 h-2 w-2 rounded-full bg-saffron-brand" />
              )}
            </span>
            <span className="truncate">{pickText(UI_COPY.navFamily, language)}</span>
          </Link>

          <Link
            href="/settings"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-bold transition-colors ${
              isSettingsActive
                ? "bg-saffron-tint text-indigo-brand"
                : "text-ink-secondary"
            }`}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            <span>{pickText(UI_COPY.navSettings, language)}</span>
          </Link>
        </nav>
      )}
    </>
  );
}
