"use client";

import Link from "next/link";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { pickText, UI_COPY } from "@/data/translations";

export function ShieldBrand({ compact = false }: { compact?: boolean }) {
  const { language } = useUnityVault();

  return (
    <Link href="/" className="group inline-flex items-center gap-2.5">
      <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-brand text-white shadow-sm transition-transform group-hover:scale-[1.03]">
        <svg
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className="h-6 w-6"
        >
          <path
            d="M16 3L6 7.4V15.3C6 21.8 10.3 27.6 16 29.4C21.7 27.6 26 21.8 26 15.3V7.4L16 3Z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="#F59E0B"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M12.2 16.2L14.9 18.9L20.2 13.4"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <div className="flex flex-col leading-none">
        <span className="text-lg font-bold tracking-tight text-indigo-brand">
          UnityVault
        </span>
        {!compact && (
          <span className="mt-0.5 text-[11px] font-medium tracking-wide text-ink-secondary">
            {pickText(UI_COPY.brandSubtitle, language)}
          </span>
        )}
      </div>
    </Link>
  );
}
