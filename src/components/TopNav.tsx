"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Headset, Shield, Users } from "lucide-react";
import { ShieldBrand } from "@/components/ShieldBrand";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { LANGUAGE_LABELS, pickText, UI_COPY } from "@/data/translations";
import type { Language } from "@/types/unityvault";

const LANGUAGES: Language[] = ["en", "hi", "mr"];

export function TopNav() {
  const pathname = usePathname();
  const { language, setLanguage, members, threats, openHelpline } =
    useUnityVault();

  const openAlertsCount = threats.filter((t) => t.status === "open").length;
  const linkedCount = members.filter((m) => !m.isSelf && m.consentActive).length;

  const isShieldActive = pathname === "/" || pathname.startsWith("/tools");
  const isFamilyActive = pathname.startsWith("/family");

  return (
    <header className="sticky top-0 z-40 border-b border-border-warm bg-surface/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <ShieldBrand />

          <nav aria-label="Primary" className="hidden items-center gap-1.5 sm:flex">
            <Link
              href="/"
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
                isShieldActive
                  ? "bg-indigo-brand text-white shadow-xs"
                  : "text-ink-secondary hover:bg-subtle hover:text-ink"
              }`}
            >
              <Shield className="h-4 w-4" aria-hidden="true" />
              <span>{pickText(UI_COPY.navShield, language)}</span>
              {openAlertsCount > 0 && (
                <span
                  className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold ${
                    isShieldActive
                      ? "bg-saffron-bright text-indigo-brand"
                      : "bg-saffron-tint text-amber-900"
                  }`}
                >
                  {openAlertsCount}
                </span>
              )}
            </Link>

            <Link
              href="/family"
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
                isFamilyActive
                  ? "bg-indigo-brand text-white shadow-xs"
                  : "text-ink-secondary hover:bg-subtle hover:text-ink"
              }`}
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>{pickText(UI_COPY.navFamily, language)}</span>
              {linkedCount > 0 && (
                <span
                  className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold ${
                    isFamilyActive
                      ? "bg-white/20 text-white"
                      : "bg-indigo-tint text-indigo-brand"
                  }`}
                >
                  +{linkedCount}
                </span>
              )}
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Language Pill */}
          <div
            role="group"
            aria-label="Language"
            className="inline-flex rounded-xl border border-border-warm bg-subtle p-1"
          >
            {LANGUAGES.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                  language === lang
                    ? "bg-saffron-brand text-white shadow-xs"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                {LANGUAGE_LABELS[lang].short}
              </button>
            ))}
          </div>

          {/* Single Safety Bot Button */}
          <button
            type="button"
            onClick={() => openHelpline()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-saffron-brand/40 bg-saffron-tint px-3 py-2 text-xs font-bold text-amber-950 transition-colors hover:bg-amber-200/70"
          >
            <Headset className="h-4 w-4 text-saffron-brand" aria-hidden="true" />
            <span>{pickText(UI_COPY.safetyBotBtn, language)}</span>
          </button>
        </div>
      </div>

      {/* Compact Mobile Navigation */}
      <div className="flex items-center justify-around border-t border-border-warm bg-canvas px-2 py-2 sm:hidden">
        <Link
          href="/"
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold ${
            isShieldActive ? "bg-indigo-brand text-white" : "text-ink-secondary"
          }`}
        >
          <Shield className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{pickText(UI_COPY.navShield, language)}</span>
          {openAlertsCount > 0 && (
            <span className="rounded-full bg-saffron-tint px-1.5 text-[11px] font-bold text-amber-900">
              {openAlertsCount}
            </span>
          )}
        </Link>

        <Link
          href="/family"
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold ${
            isFamilyActive ? "bg-indigo-brand text-white" : "text-ink-secondary"
          }`}
        >
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{pickText(UI_COPY.navFamily, language)}</span>
        </Link>
      </div>
    </header>
  );
}
