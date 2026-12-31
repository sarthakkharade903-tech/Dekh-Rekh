"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  PhoneForwarded,
  Siren,
  X,
} from "lucide-react";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { pickText, UI_COPY } from "@/data/translations";

const INCIDENT_OPTIONS = [
  {
    id: "sent_money",
    label: {
      en: "Sent Money / UPI",
      hi: "पैसे / UPI भेजे",
      mr: "पैसे / UPI पाठवले",
    },
  },
  {
    id: "shared_otp",
    label: {
      en: "Shared OTP / PIN",
      hi: "OTP / PIN साझा किया",
      mr: "OTP / PIN दिला",
    },
  },
  {
    id: "clicked_link",
    label: {
      en: "Clicked Unknown Link",
      hi: "अज्ञात लिंक खोला",
      mr: "अनोळखी लिंक उघडली",
    },
  },
  {
    id: "remote_app",
    label: {
      en: "Installed AnyDesk / APK",
      hi: "AnyDesk / अज्ञात ऐप",
      mr: "AnyDesk / अज्ञात अ‍ॅप",
    },
  },
];

export function Emergency1930Corner() {
  const pathname = usePathname();
  const { language, triggerEmergencySos } = useUnityVault();
  const [open, setOpen] = useState(false);
  const [incidentType, setIncidentType] = useState("sent_money");
  const [note, setNote] = useState("");
  const [sendingSos, setSendingSos] = useState(false);
  const [sosSentInfo, setSosSentInfo] = useState<{ sentCount: number } | null>(
    null
  );

  if (pathname.startsWith("/helpline")) {
    return null;
  }

  const hideAppChrome =
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/privacy");

  const handleTriggerSos = async () => {
    setSendingSos(true);
    const res = await triggerEmergencySos({
      incidentType,
      note: note.trim() || undefined,
    });
    setSendingSos(false);
    if (res.ok) {
      setSosSentInfo({ sentCount: res.sentCount ?? 0 });
      setNote("");
    }
  };

  const fullSosLabel = `SOS • ${pickText(UI_COPY.corner1930Label, language)}`;

  return (
    <>
      {/* Reserve bottom scroll clearance so the floating SOS pill never covers content or buttons */}
      <div
        aria-hidden="true"
        data-sos-spacer="true"
        className={hideAppChrome ? "h-16 shrink-0 sm:h-12" : "h-8 shrink-0 sm:h-10"}
      />
      <button
        type="button"
        aria-label={fullSosLabel}
        onClick={() => {
          setSosSentInfo(null);
          setOpen(true);
        }}
        className={`fixed right-3 z-30 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-red-300 bg-white/95 px-3 py-1.5 text-[11px] font-extrabold text-red-700 shadow-lg backdrop-blur-sm transition-all hover:bg-red-50 sm:right-4 sm:bottom-3 ${
          hideAppChrome ? "bottom-3" : "bottom-[4.25rem]"
        }`}
      >
        <PhoneForwarded className="h-3.5 w-3.5 shrink-0 text-red-600" aria-hidden="true" />
        <span className="sm:hidden">SOS 1930</span>
        <span className="hidden sm:inline">{fullSosLabel}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-brand/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={pickText(UI_COPY.emergencyModalTitle, language)}
        >
          <div className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl border border-red-200 bg-surface p-6 shadow-2xl">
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

            {/* Golden-Hour Family SOS Trigger */}
            <div className="space-y-2.5 rounded-2xl border border-red-200 bg-red-50/70 p-4">
              <div className="text-xs font-extrabold uppercase tracking-wide text-red-900">
                {pickText(
                  {
                    en: "I Already Clicked / Shared OTP / Paid",
                    hi: "मैंने गलती से लिंक खोला / OTP दिया / भुगतान किया",
                    mr: "मी चुकून लिंक उघडली / OTP दिला / पैसे पाठवले",
                  },
                  language
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {INCIDENT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setIncidentType(opt.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      incidentType === opt.id
                        ? "bg-red-700 text-white"
                        : "border border-red-200 bg-white text-red-900 hover:bg-red-100"
                    }`}
                  >
                    {pickText(opt.label, language)}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={pickText(
                  {
                    en: "Optional quick detail (e.g. amount or app)...",
                    hi: "संक्षिप्त जानकारी (जैसे राशि या ऐप का नाम)...",
                    mr: "थोडक्यात तपशील (उदा. रक्कम किंवा अ‍ॅप)...",
                  },
                  language
                )}
                className="h-10 w-full rounded-xl border border-red-200 bg-white px-3 text-xs text-ink focus:border-red-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={sendingSos}
                onClick={() => void handleTriggerSos()}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-extrabold text-white shadow-sm hover:bg-red-800 disabled:opacity-60"
              >
                <Siren className="h-4 w-4" />
                <span>
                  {sendingSos
                    ? pickText(
                        {
                          en: "Sending Urgent SOS...",
                          hi: "आपातकालीन SOS भेजा जा रहा है...",
                          mr: "तातडीचा SOS पाठवत आहे...",
                        },
                        language
                      )
                    : pickText(
                        {
                          en: "Alert Linked Family Now (SOS)",
                          hi: "परिवार को तुरंत SOS अलर्ट भेजें",
                          mr: "कुटुंबाला ताबडतोब SOS अलर्ट पाठवा",
                        },
                        language
                      )}
                </span>
              </button>

              {sosSentInfo && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>
                    {pickText(
                      {
                        en: `Critical SOS saved & routed (${sosSentInfo.sentCount} push pop-up${
                          sosSentInfo.sentCount === 1 ? "" : "s"
                        } dispatched). Now dial 1930!`,
                        hi: `गंभीर SOS परिवार को भेज दिया गया (${sosSentInfo.sentCount} सूचनाएं भेजी गईं)। अब तुरंत 1930 पर कॉल करें!`,
                        mr: `गंभीर SOS कुटुंबाला पाठवला आहे (${sosSentInfo.sentCount} अलर्ट पाठवले). आता लगेच 1930 वर कॉल करा!`,
                      },
                      language
                    )}
                  </span>
                </div>
              )}
            </div>

            <ol className="list-decimal space-y-2 rounded-2xl bg-canvas p-4 pl-8 text-xs leading-relaxed text-ink">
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
