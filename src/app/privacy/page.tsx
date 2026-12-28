"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Database,
  EyeOff,
  FileCheck2,
  Lock,
  Mail,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { useUnityVault } from "@/components/UnityVaultProvider";
import type { Language } from "@/types/unityvault";

const HERO_COPY: Record<
  Language,
  { badge: string; title: string; subtitle: string; back: string }
> = {
  en: {
    badge: "Privacy & Play Store Data Safety",
    title: "Dekh-Rekh Privacy Policy & Account Deletion",
    subtitle:
      "Your personal messages stay private. Only flagged scam threats are saved or shared with family members you explicitly approve.",
    back: "Back to App",
  },
  hi: {
    badge: "गोपनीयता व डेटा सुरक्षा नीति",
    title: "Dekh-Rekh गोपनीयता नीति और खाता हटाने की जानकारी",
    subtitle:
      "आपके निजी संदेश हमेशा गुप्त रहते हैं। केवल संदिग्ध धोखाधड़ी अलर्ट ही आपके द्वारा चुने गए परिवार के सदस्यों के साथ साझा होते हैं।",
    back: "ऐप पर लौटें",
  },
  mr: {
    badge: "गोपनीयता व डेटा सुरक्षा धोरण",
    title: "Dekh-Rekh गोपनीयता धोरण आणि खाते हटवण्याची माहिती",
    subtitle:
      "तुमचे खाजगी मेसेज नेहमी गुप्त राहतात. फक्त संशयास्पद फसवणुकीचे अलर्टच तुम्ही संमती दिलेल्या कुटुंबीयांसोबत शेअर केले जातात.",
    back: "अ‍ॅपवर परत जा",
  },
};

export default function PrivacyPolicyPage() {
  const { language } = useUnityVault();
  const hero = HERO_COPY[language];

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 pb-20 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-border-warm bg-white px-3.5 py-2 text-sm font-bold text-ink-secondary shadow-2xs hover:bg-subtle hover:text-indigo-brand"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{hero.back}</span>
        </Link>

        <span className="rounded-full border border-amber-200 bg-saffron-tint px-3 py-1 text-xs font-bold text-indigo-brand">
          Package ID: <span className="font-mono">app.dekhrekh.shield</span>
        </span>
      </div>

      {/* Sunlit Policy Header */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-200 bg-gradient-to-br from-white via-[#FFFDF6] to-saffron-tint/75 p-6 shadow-sm sm:p-8">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-saffron-brand via-saffron-bright to-indigo-brand"
        />
        <div className="space-y-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-brand px-3 py-1 text-xs font-bold text-white">
            <ShieldCheck className="h-3.5 w-3.5 text-saffron-bright" />
            <span>{hero.badge}</span>
          </span>
          <h1 className="text-2xl font-extrabold text-indigo-brand sm:text-3xl">
            {hero.title}
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-ink-secondary sm:text-base">
            {hero.subtitle}
          </p>
          <p className="text-xs font-semibold text-ink-muted">
            Effective Date: December 25, 2026 • Application: Dekh-Rekh (UnityVault) • Contact:{" "}
            <a
              href="mailto:lawyerassist.team@gmail.com"
              className="underline decoration-indigo-brand/30 underline-offset-2 hover:text-indigo-brand"
            >
              lawyerassist.team@gmail.com
            </a>
          </p>
        </div>
      </section>

      {/* Key Privacy Pillars */}
      <div className="grid gap-4 sm:grid-cols-2">
        <article className="space-y-2 rounded-3xl border border-border-warm bg-white p-5 shadow-2xs">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
            <EyeOff className="h-5 w-5 text-saffron-brand" />
            <span>1. Private Messages Never Leave Untrusted Gates</span>
          </h2>
          <p className="text-xs leading-relaxed text-ink-secondary sm:text-sm">
            Ordinary personal chats and standard bank transaction OTP notifications with zero links, APK references, or scam pressure are dropped locally in Stage 1 without external AI calls and are not written to the threat database. Before any suspicious text snippet is stored, OTPs, PINs, card digits, and Aadhaar numbers are automatically redacted.
          </p>
        </article>

        <article className="space-y-2 rounded-3xl border border-border-warm bg-white p-5 shadow-2xs">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
            <Users className="h-5 w-5 text-saffron-brand" />
            <span>2. Consent-First Family Circle</span>
          </h2>
          <p className="text-xs leading-relaxed text-ink-secondary sm:text-sm">
            Family linking requires explicit two-sided acceptance. Protectors only view flagged alerts that their linked member agreed to share, and sharing can be paused or revoked with one tap anytime inside Family Circle.
          </p>
        </article>

        <article className="space-y-2 rounded-3xl border border-border-warm bg-white p-5 shadow-2xs">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
            <Lock className="h-5 w-5 text-saffron-brand" />
            <span>3. Private Scan Vault &amp; Row-Level Isolation</span>
          </h2>
          <p className="text-xs leading-relaxed text-ink-secondary sm:text-sm">
            Images, PDF bills, QR screenshots, and call recordings uploaded for verification are stored inside an access-controlled private Supabase bucket (<code className="font-mono">scan-vault</code>) protected by owner-only Row Level Security (RLS) policies and time-limited signed URLs. Clean safe scans marked <code className="font-mono">is_private</code> remain strictly private to your account.
          </p>
        </article>

        <article className="space-y-2 rounded-3xl border border-border-warm bg-white p-5 shadow-2xs">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
            <Mail className="h-5 w-5 text-saffron-brand" />
            <span>4. Optional Gmail Read-Only Monitoring</span>
          </h2>
          <p className="text-xs leading-relaxed text-ink-secondary sm:text-sm">
            Gmail scanning is strictly opt-in using Google OAuth <code className="font-mono">gmail.readonly</code> scope. OAuth tokens are encrypted at rest (<code className="font-mono">AES-256-GCM</code>). Dekh-Rekh only checks headers, links, and attachment filenames to detect phishing—newsletters are skipped locally and Gmail can be disconnected anytime in one tap.
          </p>
        </article>
      </div>

      {/* Data Collected & Processors */}
      <section className="space-y-3 rounded-3xl border border-border-warm bg-white p-6 shadow-2xs">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
          <Database className="h-5 w-5 text-saffron-brand" />
          <span>5. Information We Process &amp; Security Sub-Processors</span>
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-xs leading-relaxed text-ink-secondary sm:text-sm">
          <li>
            <strong>Account Details:</strong> Name, email address, preferred language (English/Hindi/Marathi), and optional callback phone number used strictly for family SOS alerts and login authentication.
          </li>
          <li>
            <strong>Submitted Threat Evidence &amp; Safety Bot Audio:</strong> Messages, phone numbers, UPI payloads, screenshots, PDFs, or voice questions you manually submit or share via Android Share Sheet (<code className="font-mono">Share → Dekh-Rekh</code>).
          </li>
          <li>
            <strong>Permissions Used in Android App:</strong> Camera (strictly when opening QR Guard scanner), Microphone (strictly while tapping Speak in Safety Bot), and Notifications (strictly if you opt in for OS scam alerts). Dekh-Rekh Play Store TWA does <strong>not</strong> access SMS inboxes, call logs, contacts, or background accessibility services.
          </li>
          <li>
            <strong>Sub-Processors:</strong> Supabase (PostgreSQL Auth &amp; encrypted Storage), Google Gemini API (multimodal threat verification &amp; regional translation), Google Safe Browsing &amp; URLhaus (malicious URL checks), and Sarvam AI (optional Hindi/Marathi voice response synthesis).
          </li>
        </ul>
      </section>

      {/* Account & Data Deletion Guide (Play Store Requirement) */}
      <section
        id="account-deletion"
        className="space-y-3 rounded-3xl border-2 border-red-200 bg-red-50/45 p-6 shadow-2xs"
      >
        <h2 className="flex items-center gap-2 text-base font-extrabold text-red-900">
          <Trash2 className="h-5 w-5 text-red-600" />
          <span>6. How to Delete Your Account &amp; Data Permanently</span>
        </h2>
        <p className="text-xs leading-relaxed text-red-950/90 sm:text-sm">
          You can delete individual timeline items &amp; uploaded files anytime using the <strong>Delete</strong> button on any card, or permanently erase your entire Dekh-Rekh account immediately inside the app:
        </p>
        <ol className="list-decimal space-y-1.5 pl-5 text-xs font-medium text-red-950 sm:text-sm">
          <li>Sign in to Dekh-Rekh and open <strong>Settings</strong>.</li>
          <li>Scroll to <strong>Permanent Account Deletion</strong> at the bottom of Settings.</li>
          <li>Type <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold">DELETE</code> and tap <strong>Delete My Account Forever</strong>.</li>
        </ol>
        <p className="text-xs leading-relaxed text-red-900/90">
          Deleting your account permanently erases your login credentials, profile, family links, Safety Bot chat history, Gmail connection tokens, push subscriptions, threat events, and all private files inside the <code className="font-mono">scan-vault</code> storage bucket immediately with zero retention period.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-800"
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            <span>Open Settings to Manage or Delete Account</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
