"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SafetyHelplineWorkspace } from "@/components/HelplineDrawer";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { pickText, UI_COPY } from "@/data/translations";

export default function HelplinePage() {
  const { language } = useUnityVault();

  return (
    <div className="mx-auto flex h-[calc(100dvh-4.25rem)] w-full max-w-5xl flex-col gap-2 overflow-hidden px-2 pt-2 pb-16 sm:px-5 sm:py-3">
      <div className="flex shrink-0 items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3 py-1.5 text-xs font-bold text-ink-secondary shadow-2xs hover:bg-subtle hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{pickText(UI_COPY.backToShield, language)}</span>
        </Link>
      </div>

      <SafetyHelplineWorkspace variant="page" />
    </div>
  );
}
