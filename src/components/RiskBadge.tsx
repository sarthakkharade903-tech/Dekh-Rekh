"use client";

import {
  HelpCircle,
  Mail,
  MessageSquareWarning,
  PhoneCall,
  QrCode,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { pickText, RISK_LABELS, STATUS_LABELS } from "@/data/translations";
import { UNKNOWN_CALLER_LABEL } from "@/lib/unknownCaller";
import type { RiskLevel, ThreatSource, ThreatStatus } from "@/types/unityvault";

const UNKNOWN_STYLE = {
  badgeClass: "border-slate-300 bg-slate-100 text-slate-700",
  barClass: "bg-slate-400",
};

const RISK_STYLES: Record<RiskLevel, { badgeClass: string; barClass: string }> =
  {
    low: {
      badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
      barClass: "bg-amber-500",
    },
    medium: {
      badgeClass: "border-amber-300 bg-saffron-tint text-amber-900",
      barClass: "bg-saffron-brand",
    },
    high: {
      badgeClass: "border-orange-300 bg-orange-50 text-orange-800",
      barClass: "bg-orange-600",
    },
    critical: {
      badgeClass: "border-red-300 bg-red-50 text-red-800",
      barClass: "bg-red-600",
    },
  };

export function RiskBadge({
  level,
  score,
  unknown = false,
  verified = false,
}: {
  level: RiskLevel;
  score?: number;
  unknown?: boolean;
  verified?: boolean;
}) {
  const { language } = useUnityVault();

  if (unknown) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${UNKNOWN_STYLE.badgeClass}`}
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{pickText(UNKNOWN_CALLER_LABEL, language)}</span>
      </span>
    );
  }

  // Only explicitly verified entries (e.g. Trusted Whitelist matches) may say "Verified Safe".
  // Unverified items with low scores (such as 140 telemarketers scoring 12/100) show "Low Risk".
  const isVerifiedSafe = verified && level === "low";
  const style = isVerifiedSafe
    ? {
        badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
        barClass: "bg-emerald-600",
      }
    : RISK_STYLES[level];
  const label = isVerifiedSafe
    ? language === "hi"
      ? "सत्यापित सुरक्षित"
      : language === "mr"
        ? "सत्यापित सुरक्षित"
        : "Verified Safe"
    : pickText(RISK_LABELS[level], language);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${style.badgeClass}`}
    >
      {isVerifiedSafe ? (
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span>{label}</span>
      {typeof score === "number" && (
        <span className="font-mono opacity-80">• {score}/100</span>
      )}
    </span>
  );
}

export function StatusPill({ status }: { status: ThreatStatus }) {
  const { language } = useUnityVault();
  const label = pickText(STATUS_LABELS[status], language);

  switch (status) {
    case "marked_safe":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {label}
        </span>
      );
    case "family_acknowledged":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-tint px-2.5 py-1 text-xs font-semibold text-indigo-brand">
          {label}
        </span>
      );
    case "confirmed_scam":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-800">
          {label}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-saffron-brand/40 bg-saffron-tint px-2.5 py-1 text-xs font-semibold text-amber-900">
          {label}
        </span>
      );
  }
}

export function SourceIcon({
  source,
  className = "h-5 w-5",
}: {
  source: ThreatSource;
  className?: string;
}) {
  switch (source) {
    case "message":
      return <MessageSquareWarning className={className} aria-hidden="true" />;
    case "call":
      return <PhoneCall className={className} aria-hidden="true" />;
    case "email":
      return <Mail className={className} aria-hidden="true" />;
    case "qr":
      return <QrCode className={className} aria-hidden="true" />;
  }
}

export function getRiskBarClass(level: RiskLevel, unknown = false): string {
  return unknown ? UNKNOWN_STYLE.barClass : RISK_STYLES[level].barClass;
}
