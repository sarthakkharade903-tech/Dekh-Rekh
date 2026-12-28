"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Headset,
  Lock,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import {
  getRiskBarClass,
  RiskBadge,
  SourceIcon,
  StatusPill,
} from "@/components/RiskBadge";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { VaultMediaList } from "@/components/VaultMediaList";
import { formatRelativeTime, pickText, UI_COPY } from "@/data/translations";
import {
  buildAskSafetyBotPrompt,
  isUnknownCallerRecord,
  UNKNOWN_CALLER_LABEL,
} from "@/lib/unknownCaller";

const DRAWER_EXTRA_LABELS = {
  vaultMedia: {
    en: "Stored Vault Media",
    hi: "वॉल्ट में सुरक्षित फ़ाइलें",
    mr: "वॉल्टमध्ये जतन केलेल्या फाइल्स",
  },
  copy1930Btn: {
    en: "Copy 1930 Complaint Brief",
    hi: "1930 शिकायत सारांश कॉपी करें",
    mr: "१९३० तक्रार तपशील कॉपी करा",
  },
  copied1930Btn: {
    en: "Copied 1930 Brief",
    hi: "1930 सारांश कॉपी हो गया",
    mr: "१९३० तपशील कॉपी झाला",
  },
  privateVaultTitle: {
    en: "Private Safe Vault Item:",
    hi: "निजी सेफ वॉल्ट आइटम:",
    mr: "खाजगी सेफ वॉल्ट आयटम:",
  },
  privateVaultDesc: {
    en: "Visible only to you. Linked family members cannot view this snippet or its stored files unless you explicitly share it.",
    hi: "यह केवल आपको दिखता है। जब तक आप स्वयं साझा नहीं करते, परिवार के सदस्य इस अंश या इसकी फ़ाइलों को नहीं देख सकते।",
    mr: "हे फक्त तुम्हालाच दिसते. तुम्ही स्वतः शेअर केल्याशिवाय कुटुंबातील सदस्य हा मजकूर किंवा यातील फाइल्स पाहू शकत नाहीत.",
  },
  privateNoteHeading: {
    en: "Your Private Note",
    hi: "आपका निजी नोट",
    mr: "तुमची खाजगी नोंद",
  },
  privateNotePlaceholder: {
    en: "Add a private personal note (only you can see this)...",
    hi: "निजी व्यक्तिगत नोट लिखें (केवल आपको दिखेगा)...",
    mr: "खाजगी वैयक्तिक नोंद जोडा (फक्त तुम्हालाच दिसेल)...",
  },
  privateSaveNoteBtn: {
    en: "Save Private Note",
    hi: "निजी नोट सहेजें",
    mr: "खाजगी नोंद जतन करा",
  },
  callPrefix: { en: "Call", hi: "कॉल करें:", mr: "कॉल करा:" },
  deleteAria: {
    en: "Delete item and stored files permanently",
    hi: "अलर्ट और सहेजी गई फ़ाइलें स्थायी रूप से हटाएं",
    mr: "अलर्ट आणि जतन केलेल्या फाइल्स कायमस्वरूपी हटवा",
  },
} as const;

export function ThreatInspectionDrawer() {
  const {
    threats,
    members,
    selectedThreatId,
    closeThreatDrawer,
    language,
    openHelpline,
    acknowledgeThreat,
    markThreatSafe,
    confirmThreatScam,
    deleteThreat,
  } = useUnityVault();

  const [familyNote, setFamilyNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied1930, setCopied1930] = useState(false);

  const threat = threats.find((t) => t.id === selectedThreatId);
  if (!threat) return null;
  const isUnknown = isUnknownCallerRecord(threat);

  const handleCopy1930Brief = async () => {
    const istTime = new Date(threat.createdAt).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "short",
    });
    const ind = threat.indicators;
    const indicatorLines = [
      ind.senderLabel ? `Sender: ${ind.senderLabel}` : "",
      ind.phoneNumber ? `Caller / Phone: ${ind.phoneNumber}` : "",
      ind.upiAddress ? `UPI ID: ${ind.upiAddress}` : "",
      ind.upiPayeeName ? `UPI Payee: ${ind.upiPayeeName}` : "",
      ind.upiAmount ? `Amount Requested: ${ind.upiAmount}` : "",
      ind.urls && ind.urls.length > 0 ? `URLs: ${ind.urls.join(", ")}` : "",
      ind.attachmentName ? `Attachment: ${ind.attachmentName}` : "",
    ].filter(Boolean);

    const brief = [
      "=== 1930 CYBERCRIME / NCRP INCIDENT BRIEF ===",
      `Time (IST): ${istTime} IST`,
      `Channel: ${threat.source.toUpperCase()}`,
      `Category: ${pickText(threat.scamCategory, "en")}`,
      `Risk Score: ${threat.riskScore}/100 (${threat.riskLevel.toUpperCase()})`,
      `Affected Member: ${threat.memberName}`,
      "",
      "--- Suspected Indicators ---",
      indicatorLines.length > 0 ? indicatorLines.join("\n") : "None extracted",
      "",
      "--- Redacted Message / Evidence ---",
      threat.flaggedSnippet,
      "",
      "--- Detected Fraud Signals ---",
      ...threat.ruleSignals.map((s) => `• ${pickText(s, "en")}`),
      "",
      "Action: Dial 1930 immediately or file at https://cybercrime.gov.in (Chakshu: https://sancharsaathi.gov.in/sfc/)",
    ].join("\n");

    try {
      await navigator.clipboard.writeText(brief);
      setCopied1930(true);
      setTimeout(() => setCopied1930(false), 2500);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  };

  const ownerMember = members.find((m) => m.id === threat.memberId);
  const memberPhone =
    ownerMember && !ownerMember.isSelf && ownerMember.phone?.trim()
      ? ownerMember.phone.trim()
      : null;

  const quickNotes = threat.isPrivate
    ? language === "hi"
      ? [
          "जांच लिया — सुरक्षित व्यक्तिगत रिकॉर्ड",
          "केवल मेरे संदर्भ के लिए रखें",
          "कोई कार्रवाई आवश्यक नहीं",
        ]
      : language === "mr"
        ? [
            "तपासले — सुरक्षित वैयक्तिक नोंद",
            "फक्त माझ्या संदर्भासाठी ठेवा",
            "कोणत्याही कृतीची गरज नाही",
          ]
        : [
            "Checked — personal safe record",
            "Keep for my private reference",
            "No action needed",
          ]
    : threat.source === "qr"
      ? language === "hi"
        ? [
            "यह QR स्कैन न करें और UPI PIN न डालें — मैं देख रहा हूँ",
            "दुकान का नाम सही है — यह भुगतान सुरक्षित है",
            "नकली कैशबैक QR की पुष्टि — इसे तुरंत हटाएं",
          ]
        : language === "mr"
          ? [
              "हा QR स्कॅन करू नका व UPI PIN टाकू नका — मी तपासतो",
              "दुकानाचे नाव बरोबर आहे — हा व्यवहार सुरक्षित आहे",
              "बनावट कॅशबॅक QR निश्चित — लगेच डिलीट करा",
            ]
          : [
              "Do NOT enter UPI PIN on this QR — checking now",
              "Payee name verified — safe to pay merchant",
              "Confirmed fake QR trap — ignore & delete",
            ]
      : threat.source === "call"
        ? language === "hi"
          ? [
              "फोन काट दें और कोई भी OTP न बताएं — मैं कॉल कर रहा हूँ",
              "यह परिचित संपर्क है — चिंता की बात नहीं",
              "धोखाधड़ी कॉल की पुष्टि — नंबर ब्लॉक किया गया",
            ]
          : language === "mr"
            ? [
                "फोन बंद करा आणि कोणताही OTP देऊ नका — मी आत्ता कॉल करतो",
                "हा ओळखीचा नंबर आहे — काळजी करू नका",
                "फसवणुकीचा कॉल निश्चित — नंबर ब्लॉक केला",
              ]
            : [
                "Hang up and share nothing — calling you right now",
                "Known safe caller — added to Trusted Whitelist",
                "Confirmed impersonation call — number blocked",
              ]
        : language === "hi"
          ? [
              "लिंक न खोलें और AnyDesk डाउनलोड न करें — मैं कॉल कर रहा हूँ",
              "आधिकारिक जांच सुरक्षित है — चिंता न करें",
              "फिशिंग संदेश की पुष्टि — इसे डिलीट करें",
            ]
          : language === "mr"
            ? [
                "लिंक उघडू नका व AnyDesk घेऊ नका — मी कॉल करतो",
                "अधिकृत तपासणी सुरक्षित आहे — काळजी करू नका",
                "बनावट मेसेज निश्चित — ताबडतोब डिलीट करा",
              ]
            : [
                "Don't tap link or install apps — calling you now",
                "Checked via official channel — safe to keep",
                "Confirmed phishing scam — delete & ignore",
              ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-indigo-brand/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={pickText(threat.title, language)}
    >
      <div className="flex h-full w-full max-w-xl flex-col bg-surface shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border-warm bg-canvas px-6 py-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-brand text-white">
                <SourceIcon source={threat.source} className="h-4 w-4" />
              </span>
              <RiskBadge
                level={threat.riskLevel}
                score={threat.riskScore}
                unknown={isUnknown}
              />
              {isUnknown ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                  {pickText(UNKNOWN_CALLER_LABEL, language)}
                </span>
              ) : (
                <StatusPill status={threat.status} />
              )}
            </div>
            <h2 className="text-xl font-bold text-ink">
              {pickText(threat.title, language)}
            </h2>
            <p className="text-xs font-medium text-ink-secondary">
              {pickText(UI_COPY.forMemberPrefix, language)}{" "}
              <strong className="text-ink">{threat.memberName}</strong> •{" "}
              {pickText(threat.scamCategory, language)} •{" "}
              {formatRelativeTime(threat.createdAt, language)}
            </p>
          </div>

          <button
            type="button"
            onClick={closeThreatDrawer}
            aria-label={pickText(UI_COPY.closeLabel, language)}
            className="rounded-xl border border-border-warm bg-surface p-2 text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div className="rounded-2xl border border-border-warm bg-canvas p-4">
            <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-ink-secondary">
              <span>{pickText(UI_COPY.drawerRiskScore, language)}</span>
              <span className="font-mono text-sm text-ink">
                {isUnknown
                  ? pickText(UNKNOWN_CALLER_LABEL, language)
                  : `${threat.riskScore} / 100`}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-subtle">
              <div
                className={`h-full rounded-full transition-all ${getRiskBarClass(
                  threat.riskLevel,
                  isUnknown
                )}`}
                style={{ width: `${isUnknown ? 100 : threat.riskScore}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-ink-secondary">
              {pickText(UI_COPY.drawerScoreNote, language)}
            </p>
          </div>

          {threat.isPrivate ? (
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <div className="text-xs leading-relaxed text-emerald-950">
                <span className="font-bold">
                  {pickText(DRAWER_EXTRA_LABELS.privateVaultTitle, language)}
                </span>{" "}
                {pickText(DRAWER_EXTRA_LABELS.privateVaultDesc, language)}
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-tint/70 p-4">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-brand" />
              <div className="text-xs leading-relaxed text-indigo-brand">
                <span className="font-bold">
                  {pickText(UI_COPY.drawerPrivacyTitle, language)}
                </span>{" "}
                {pickText(UI_COPY.drawerPrivacyDesc, language)}
              </div>
            </div>
          )}

          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold uppercase tracking-wide text-ink-secondary">
                {pickText(UI_COPY.drawerSummaryHeading, language)}
              </h3>
              <button
                type="button"
                onClick={() => {
                  const titleText = pickText(threat.title, language);
                  closeThreatDrawer();
                  openHelpline({
                    threatId: threat.id,
                    portalSource: threat.source,
                    threatTitle: titleText,
                    threatSnippet: threat.flaggedSnippet,
                    isUnknownCaller: isUnknown,
                    preferredMode: "call",
                    initialQuestion: buildAskSafetyBotPrompt({
                      titleText,
                      language,
                      isUnknown,
                      mode: "inspect",
                    }),
                  });
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-brand hover:text-saffron-brand"
              >
                <Headset className="h-3.5 w-3.5 text-saffron-brand" />
                <span>{pickText(UI_COPY.drawerAskBotBtn, language)}</span>
              </button>
            </div>
            <p className="rounded-2xl border border-border-warm bg-surface p-4 text-base leading-relaxed text-ink">
              {pickText(threat.explanation, language)}
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-wide text-ink-secondary">
              {pickText(UI_COPY.drawerSnippetHeading, language)}
            </h3>
            <div className="rounded-2xl border border-border-warm bg-subtle p-4 font-mono text-xs leading-relaxed text-ink">
              {threat.flaggedSnippet}
            </div>
            {threat.attachments && threat.attachments.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                  {pickText(DRAWER_EXTRA_LABELS.vaultMedia, language)} (
                  {threat.attachments.length})
                </div>
                <VaultMediaList attachments={threat.attachments} />
              </div>
            )}
          </section>

          <section className="space-y-2.5">
            <h3 className="text-sm font-bold uppercase tracking-wide text-ink-secondary">
              {pickText(UI_COPY.drawerReasonsHeading, language)}
            </h3>
            <ul className="space-y-2">
              {threat.ruleSignals.map((signal, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-border-warm bg-canvas px-3.5 py-2.5 text-sm text-ink"
                >
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-saffron-brand" />
                  <span>{pickText(signal, language)}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold uppercase tracking-wide text-ink-secondary">
                {pickText(UI_COPY.drawerIndicatorsHeading, language)}
              </h3>
              <button
                type="button"
                onClick={() => void handleCopy1930Brief()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-bold text-red-800 hover:bg-red-100"
              >
                {copied1930 ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>
                  {copied1930
                    ? pickText(DRAWER_EXTRA_LABELS.copied1930Btn, language)
                    : pickText(DRAWER_EXTRA_LABELS.copy1930Btn, language)}
                </span>
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {threat.indicators.senderLabel && (
                <div className="rounded-xl border border-border-warm bg-canvas p-3">
                  <div className="text-[11px] font-semibold uppercase text-ink-muted">
                    {pickText(UI_COPY.indicatorSender, language)}
                  </div>
                  <div className="mt-1 truncate font-mono text-xs font-semibold text-ink">
                    {threat.indicators.senderLabel}
                  </div>
                </div>
              )}
              {threat.indicators.phoneNumber && (
                <div className="rounded-xl border border-border-warm bg-canvas p-3">
                  <div className="text-[11px] font-semibold uppercase text-ink-muted">
                    {pickText(UI_COPY.indicatorPhone, language)}
                  </div>
                  <div className="mt-1 font-mono text-xs font-semibold text-ink">
                    {threat.indicators.phoneNumber}
                  </div>
                </div>
              )}
              {threat.indicators.upiAddress && (
                <div className="rounded-xl border border-border-warm bg-canvas p-3">
                  <div className="text-[11px] font-semibold uppercase text-ink-muted">
                    {pickText(UI_COPY.indicatorUpiVpa, language)}
                  </div>
                  <div className="mt-1 truncate font-mono text-xs font-semibold text-ink">
                    {threat.indicators.upiAddress}
                  </div>
                </div>
              )}
              {threat.indicators.upiAmount && (
                <div className="rounded-xl border border-border-warm bg-canvas p-3">
                  <div className="text-[11px] font-semibold uppercase text-ink-muted">
                    {pickText(UI_COPY.indicatorUpiAmount, language)}
                  </div>
                  <div className="mt-1 font-mono text-xs font-semibold text-red-700">
                    {threat.indicators.upiAmount}
                  </div>
                </div>
              )}
              {threat.indicators.urls?.map((url) => (
                <div
                  key={url}
                  className="rounded-xl border border-border-warm bg-canvas p-3 sm:col-span-2"
                >
                  <div className="text-[11px] font-semibold uppercase text-ink-muted">
                    {pickText(UI_COPY.indicatorUrl, language)}
                  </div>
                  <div className="mt-1 break-all font-mono text-xs font-semibold text-red-700">
                    {url}
                  </div>
                </div>
              ))}
              {threat.indicators.attachmentName && (
                <div className="rounded-xl border border-border-warm bg-canvas p-3 sm:col-span-2">
                  <div className="text-[11px] font-semibold uppercase text-ink-muted">
                    {pickText(UI_COPY.indicatorAttachment, language)}
                  </div>
                  <div className="mt-1 font-mono text-xs font-semibold text-ink">
                    {threat.indicators.attachmentName}
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-wide text-ink-secondary">
              {pickText(UI_COPY.drawerNextStepsHeading, language)}
            </h3>
            <div className="space-y-2">
              {threat.recommendedActions.map((act, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-sm text-emerald-950"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <span>{pickText(act, language)}</span>
                </div>
              ))}
            </div>
          </section>

          {threat.familyNote && (
            <div
              className={`rounded-2xl border p-4 text-sm ${
                threat.isPrivate
                  ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                  : "border-indigo-200 bg-indigo-tint text-indigo-brand"
              }`}
            >
              <div className="text-xs font-bold uppercase tracking-wider">
                {threat.isPrivate
                  ? pickText(DRAWER_EXTRA_LABELS.privateNoteHeading, language)
                  : pickText(UI_COPY.drawerFamilyNoteHeading, language)}
              </div>
              <p className="mt-1">{threat.familyNote}</p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="space-y-3 border-t border-border-warm bg-canvas px-6 py-4">
          <div className="flex flex-wrap gap-1.5">
            {quickNotes.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setFamilyNote(preset)}
                className="rounded-lg border border-border-warm bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-secondary hover:border-indigo-brand hover:text-indigo-brand"
              >
                {preset}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={familyNote}
            onChange={(e) => setFamilyNote(e.target.value)}
            placeholder={
              threat.isPrivate
                ? pickText(DRAWER_EXTRA_LABELS.privateNotePlaceholder, language)
                : pickText(UI_COPY.drawerNotePlaceholder, language)
            }
            className="w-full rounded-xl border border-border-warm bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-indigo-brand focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            {memberPhone && !threat.isPrivate && (
              <a
                href={`tel:${memberPhone.replace(/\s+/g, "")}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <Phone className="h-4 w-4" />
                <span>
                  {pickText(DRAWER_EXTRA_LABELS.callPrefix, language)}{" "}
                  {ownerMember?.name}
                </span>
              </a>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await acknowledgeThreat(
                  threat.id,
                  familyNote.trim() || undefined
                );
                setFamilyNote("");
                setBusy(false);
              }}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-brand px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-indigo-soft disabled:opacity-60"
            >
              <UserCheck className="h-4 w-4" />
              <span>
                {threat.isPrivate
                  ? pickText(DRAWER_EXTRA_LABELS.privateSaveNoteBtn, language)
                  : pickText(UI_COPY.drawerAcknowledgeBtn, language)}
              </span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await markThreatSafe(threat.id);
                setBusy(false);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{pickText(UI_COPY.drawerMarkSafeBtn, language)}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await confirmThreatScam(threat.id);
                setBusy(false);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-800 hover:bg-red-100 disabled:opacity-60"
            >
              {pickText(UI_COPY.drawerConfirmScamBtn, language)}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await deleteThreat(threat.id);
                setBusy(false);
              }}
              aria-label={pickText(DRAWER_EXTRA_LABELS.deleteAria, language)}
              title={pickText(DRAWER_EXTRA_LABELS.deleteAria, language)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2.5 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
