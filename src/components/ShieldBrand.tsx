"use client";

import Link from "next/link";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { pickText, UI_COPY } from "@/data/translations";

export function ShieldBrand({
  compact = false,
  href = "/",
}: {
  compact?: boolean;
  href?: string;
}) {
  const { language } = useUnityVault();

  return (
    <Link href={href} className="group inline-flex items-center gap-3">
      {/* Bespoke Dekh-Rekh "Guardian Eye & Family Embrace" Emblem */}
      <span className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-brand via-indigo-soft to-[#16133B] text-white shadow-md ring-1 ring-saffron-bright/30 transition-transform group-hover:scale-[1.04]">
        <svg
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="h-7 w-7"
        >
          {/* Outer protective family embrace arc */}
          <path
            d="M5.5 18C8.8 11.4 13.6 8.4 18 8.4C22.4 8.4 27.2 11.4 30.5 18"
            stroke="#F59E0B"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M8.5 21.5C11.4 25.8 14.6 27.6 18 27.6C21.4 27.6 24.6 25.8 27.5 21.5"
            stroke="#FFFFFF"
            strokeOpacity="0.92"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Watchful guardian core */}
          <circle
            cx="18"
            cy="18"
            r="4.6"
            fill="#F59E0B"
            fillOpacity="0.22"
            stroke="#F59E0B"
            strokeWidth="1.9"
          />
          <circle cx="18" cy="18" r="2.1" fill="#FFFFFF" />
        </svg>
      </span>
      <div className="flex flex-col leading-none">
        <span className="text-lg font-extrabold tracking-tight text-indigo-brand">
          Dekh-Rekh
        </span>
        {!compact && (
          <span className="mt-0.5 text-[10px] font-bold tracking-[0.12em] text-saffron-brand">
            {pickText(UI_COPY.brandSubtitle, language)}
          </span>
        )}
      </div>
    </Link>
  );
}
