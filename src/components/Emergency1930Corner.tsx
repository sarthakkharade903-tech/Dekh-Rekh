"use client";

import { useState } from "react";
import { AlertTriangle, PhoneForwarded, X } from "lucide-react";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { pickText, UI_COPY } from "@/data/translations";

export function Emergency1930Corner() {
  const { language } = useUnityVault();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed right-4 bottom-4 z-30 inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-surface/95 px-3.5 py-2 text-xs font-extrabold text-red-700 shadow-md backdrop-blur-sm transition-all hover:bg-red-50"
      >
        <PhoneForwarded className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
        <span>{pickText(UI_COPY.corner1930Label, language)}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-brand/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={pickText(UI_COPY.emergencyModalTitle, language)}
        >
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-red-200 bg-surface p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-base font-extrabold text-red-800">
                <AlertTriangle className="h-5 w-5 shrink-0 text-red-600" />
                <span>{pickText(UI_COPY.emergencyModalTitle, language)}</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={pickText(UI_COPY.closeLabel, language)}
                className="rounded-xl p-1 text-ink-muted hover:bg-subtle hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-sm leading-relaxed text-ink-secondary">
              {pickText(UI_COPY.emergencyModalDesc, language)}
            </p>

            <ol className="list-decimal space-y-2 rounded-2xl bg-red-50/70 p-4 pl-8 text-sm text-red-950">
              <li>{pickText(UI_COPY.emergencyStep1, language)}</li>
              <li>{pickText(UI_COPY.emergencyStep2, language)}</li>
              <li>{pickText(UI_COPY.emergencyStep3, language)}</li>
            </ol>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <a
                href="tel:1930"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700"
              >
                <PhoneForwarded className="h-4 w-4" />
                <span>{pickText(UI_COPY.dial1930Btn, language)}</span>
              </a>
              <a
                href="https://cybercrime.gov.in"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center rounded-xl border border-border-warm bg-canvas px-4 py-2.5 text-sm font-semibold text-ink hover:bg-subtle"
              >
                {pickText(UI_COPY.openPortalBtn, language)}
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
