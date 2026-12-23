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
      {/* Official Dekh-Rekh Brand Emblem */}
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#FFFBF5] p-0.5 shadow-sm ring-1 ring-border-warm transition-transform group-hover:scale-[1.04]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.png"
          alt="Dekh-Rekh"
          width={38}
          height={38}
          className="h-full w-full object-contain"
        />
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
