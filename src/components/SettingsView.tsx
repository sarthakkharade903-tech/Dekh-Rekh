"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellOff,
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  KeyRound,
  LogOut,
  Phone,
  Send,
  Smartphone,
  Trash2,
  User,
} from "lucide-react";
import { useUnityVault } from "@/components/UnityVaultProvider";
import {
  AUTH_COPY,
  LANGUAGE_LABELS,
  pickText,
  PWA_INSTALL_COPY,
  UI_COPY,
} from "@/data/translations";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { createClient } from "@/lib/supabase/client";
import type { Language } from "@/types/unityvault";

const LANGUAGES: Language[] = ["en", "hi", "mr"];

export function SettingsView() {
  const router = useRouter();
  const {
    profile,
    language,
    setLanguage,
    updateDisplayName,
    updateProfilePhone,
    pushSupported,
    pushPermission,
    pushSubscribed,
    pushSchemaPending,
    deviceTokens,
    enablePushAlerts,
    disablePushAlerts,
    sendTestPushPopup,
    generateDeviceToken,
    deleteDeviceToken,
    signOut,
  } = useUnityVault();

  const [nameInput, setNameInput] = useState<string | null>(null);
  const [phoneInput, setPhoneInput] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [showPairingAdvanced, setShowPairingAdvanced] = useState(false);
  const [deviceLabel, setDeviceLabel] = useState("");
  const { canPrompt, isStandalone, isIosSafari, installBusy, promptInstall } =
    usePwaInstall();
  const pwaCopy = PWA_INSTALL_COPY[language];

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [updatingPass, setUpdatingPass] = useState(false);
  const [passFeedback, setPassFeedback] = useState<{
    type: "error" | "success";
    kind?: "length" | "mismatch" | "other" | "success";
    message: string;
  } | null>(null);

  const syncPasswordFeedback = (nextNew: string, nextConfirm: string) => {
    setPassFeedback((prev) => {
      if (!prev || prev.type !== "error") return prev;
      if (prev.kind === "mismatch" && nextNew === nextConfirm) return null;
      if (prev.kind === "length" && nextNew.length >= 6) return null;
      return prev;
    });
  };

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") return;
    setDeletingAccount(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/profile", { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setDeleteError(data.error || "Could not delete account.");
        setDeletingAccount(false);
        return;
      }
      const supabase = createClient();
      await supabase.auth.signOut().catch(() => {});
      router.push("/login?deleted=1");
      router.refresh();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Could not delete account."
      );
      setDeletingAccount(false);
    }
  };

  const effectiveName = nameInput ?? profile?.fullName ?? "";
  const effectivePhone = phoneInput ?? profile?.phone ?? "";

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveName.trim()) return;
    setSavingName(true);
    await updateDisplayName(effectiveName.trim());
    if (phoneInput !== null) {
      await updateProfilePhone(phoneInput);
    }
    setNameInput(null);
    setPhoneInput(null);
    setSavingName(false);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassFeedback(null);

    if (newPassword.length < 6) {
      setPassFeedback({
        type: "error",
        kind: "length",
        message: pickText(UI_COPY.passwordMinLengthError, language),
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPassFeedback({
        type: "error",
        kind: "mismatch",
        message: pickText(UI_COPY.passwordMismatchError, language),
      });
      return;
    }

    setUpdatingPass(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        setPassFeedback({ type: "error", kind: "other", message: error.message });
      } else {
        setNewPassword("");
        setConfirmPassword("");
        setPassFeedback({
          type: "success",
          kind: "success",
          message: pickText(UI_COPY.passwordUpdatedMsg, language),
        });
      }
    } catch (err) {
      setPassFeedback({
        type: "error",
        kind: "other",
        message:
          err instanceof Error ? err.message : "Could not update password.",
      });
    } finally {
      setUpdatingPass(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-3 py-4 pb-24 sm:px-6 sm:py-6 sm:pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-border-warm bg-white px-3.5 py-2 text-sm font-bold text-ink-secondary shadow-2xs hover:bg-subtle hover:text-indigo-brand"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{pickText(UI_COPY.backToShield, language)}</span>
        </Link>

        <button
          type="button"
          onClick={() => void signOut()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-warm bg-white px-3.5 py-2 text-xs font-bold text-ink-secondary shadow-2xs hover:bg-subtle hover:text-indigo-brand"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{pickText(UI_COPY.signOutBtn, language)}</span>
        </button>
      </div>

      {/* Sunlit Settings Header */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-200 bg-gradient-to-br from-white via-[#FFFDF6] to-saffron-tint/70 p-6 shadow-sm sm:p-7">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-saffron-brand via-saffron-bright to-indigo-brand"
        />
        <h1 className="text-2xl font-extrabold text-indigo-brand sm:text-3xl">
          {pickText(UI_COPY.settingsTitle, language)}
        </h1>
        <p className="mt-1.5 text-sm text-ink-secondary">
          {pickText(UI_COPY.settingsSub, language)}
        </p>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Profile Name & Language */}
        <section className="rounded-3xl border border-border-warm bg-surface p-6 shadow-xs">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
            <User className="h-5 w-5 text-saffron-brand" />
            <span>{pickText(UI_COPY.profileSectionTitle, language)}</span>
          </h2>

          <form onSubmit={handleSaveName} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="settings-name"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-secondary"
              >
                {pickText(UI_COPY.displayNameLabel, language)}
              </label>
              <input
                id="settings-name"
                type="text"
                required
                value={effectiveName}
                onChange={(e) => setNameInput(e.target.value)}
                className="h-11 w-full rounded-xl border border-border-warm bg-canvas px-3.5 text-sm text-ink focus:border-indigo-brand focus:outline-none"
              />
            </div>

            {profile?.email && (
              <div className="rounded-xl border border-border-warm bg-canvas px-3.5 py-2.5 text-xs text-ink-secondary">
                {profile.email}
              </div>
            )}

            <div>
              <label
                htmlFor="settings-phone"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-secondary"
              >
                Callback Phone (Optional — 1-Tap Family Call)
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-ink-muted" />
                <input
                  id="settings-phone"
                  type="tel"
                  value={effectivePhone}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="h-11 w-full rounded-xl border border-border-warm bg-canvas pr-3.5 pl-10 text-sm text-ink focus:border-indigo-brand focus:outline-none"
                />
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-secondary">
                Language
              </span>
              <div className="grid grid-cols-3 gap-2">
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`h-10 rounded-xl border text-xs font-bold transition-colors ${
                      language === lang
                        ? "border-indigo-brand bg-indigo-brand text-white"
                        : "border-border-warm bg-canvas text-ink-secondary hover:text-ink"
                    }`}
                  >
                    {LANGUAGE_LABELS[lang].native}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingName || !effectiveName.trim()}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-brand px-4 text-sm font-bold text-white hover:bg-indigo-soft disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4 text-saffron-bright" />
              <span>
                {savingName ? "..." : pickText(UI_COPY.saveProfileBtn, language)}
              </span>
            </button>
          </form>
        </section>

        {/* Change Password */}
        <section className="rounded-3xl border border-border-warm bg-surface p-6 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
              <KeyRound className="h-5 w-5 text-saffron-brand" />
              <span>{pickText(UI_COPY.passwordSectionTitle, language)}</span>
            </h2>
            <button
              type="button"
              onClick={() => setShowPasswords((v) => !v)}
              aria-label="Toggle password visibility"
              className="rounded-lg p-1.5 text-ink-muted hover:bg-subtle hover:text-ink"
            >
              {showPasswords ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>

          {passFeedback && (
            <div
              role="status"
              className={`mt-4 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold ${
                passFeedback.type === "error"
                  ? "border-red-200 bg-red-50 text-red-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {passFeedback.message}
            </div>
          )}

          <form onSubmit={handleUpdatePassword} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="settings-new-pass"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-secondary"
              >
                {pickText(UI_COPY.newPasswordLabel, language)}
              </label>
              <input
                id="settings-new-pass"
                type={showPasswords ? "text" : "password"}
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewPassword(val);
                  syncPasswordFeedback(val, confirmPassword);
                }}
                placeholder={pickText(AUTH_COPY.passwordMinPlaceholder, language)}
                className="h-11 w-full rounded-xl border border-border-warm bg-canvas px-3.5 text-sm text-ink focus:border-indigo-brand focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="settings-confirm-pass"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-secondary"
              >
                {pickText(UI_COPY.confirmPasswordLabel, language)}
              </label>
              <input
                id="settings-confirm-pass"
                type={showPasswords ? "text" : "password"}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => {
                  const val = e.target.value;
                  setConfirmPassword(val);
                  syncPasswordFeedback(newPassword, val);
                }}
                placeholder="••••••••"
                className="h-11 w-full rounded-xl border border-border-warm bg-canvas px-3.5 text-sm text-ink focus:border-indigo-brand focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={updatingPass || !newPassword || !confirmPassword}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-indigo-brand/30 bg-indigo-tint px-4 text-sm font-bold text-indigo-brand hover:bg-indigo-brand hover:text-white disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              <span>
                {updatingPass
                  ? "..."
                  : pickText(UI_COPY.updatePasswordBtn, language)}
              </span>
            </button>
          </form>
        </section>
      </div>

      {/* Browser & Phone Web Push Pop-Ups */}
      <section className="rounded-3xl border border-border-warm bg-surface p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
              {pushSubscribed ? (
                <Bell className="h-5 w-5 text-emerald-600" />
              ) : (
                <BellOff className="h-5 w-5 text-saffron-brand" />
              )}
              <span>Instant Laptop & Phone Scam Pop-Ups</span>
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-ink-secondary">
              {pushSchemaPending
                ? "Run supabase/migrations/004_phase4_push_and_sos.sql in Supabase SQL Editor first to activate push subscriptions."
                : pushSubscribed
                  ? "Active on this browser — Medium, High, Critical & SOS alerts will pop up automatically even when this tab is minimized."
                  : !pushSupported
                    ? "Web Push requires Chrome/Edge on localhost or an HTTPS domain."
                    : pushPermission === "denied"
                      ? "Notifications are blocked in Chrome/Edge site settings. Reset site permissions to Allow and retry."
                      : "Enable instant OS corner pop-ups so you never miss an urgent threat or family SOS."}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {pushSubscribed ? (
              <>
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={async () => {
                    setPushBusy(true);
                    await sendTestPushPopup();
                    setPushBusy(false);
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-indigo-brand px-4 text-xs font-bold text-white hover:bg-indigo-soft disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5 text-saffron-bright" />
                  <span>Send Test Pop-Up</span>
                </button>
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={async () => {
                    setPushBusy(true);
                    await disablePushAlerts();
                    setPushBusy(false);
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border-warm bg-canvas px-4 text-xs font-bold text-ink-secondary hover:text-ink disabled:opacity-60"
                >
                  Pause Alerts
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={pushBusy || !pushSupported || pushSchemaPending}
                onClick={async () => {
                  setPushBusy(true);
                  await enablePushAlerts();
                  setPushBusy(false);
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-saffron-brand px-4 text-xs font-extrabold text-white hover:bg-saffron-bright hover:text-indigo-brand disabled:opacity-55"
              >
                <Bell className="h-4 w-4" />
                <span>{pushBusy ? "Enabling..." : "Enable Scam Pop-Ups"}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Installable PWA App & Android WhatsApp Share Sheet */}
      <section className="rounded-3xl border border-border-warm bg-surface p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
              <Smartphone className="h-5 w-5 text-saffron-brand" />
              <span>{pwaCopy.settingsTitle}</span>
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-ink-secondary">
              {isStandalone
                ? pwaCopy.installedLabel
                : isIosSafari
                  ? pwaCopy.iosTip
                  : pwaCopy.settingsDesc}
            </p>
            {!isStandalone && !canPrompt && !isIosSafari && (
              <p className="text-[11px] font-semibold text-indigo-brand">
                {pwaCopy.manualHint}
              </p>
            )}
          </div>

          {!isStandalone && canPrompt && (
            <button
              type="button"
              disabled={installBusy}
              onClick={() => void promptInstall()}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-indigo-brand px-4 text-xs font-extrabold text-white hover:bg-indigo-soft disabled:opacity-60"
            >
              <Download className="h-4 w-4 text-saffron-bright" />
              <span>
                {installBusy ? pwaCopy.installingBtn : pwaCopy.installBtn}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* Collapsible Companion Mobile App Pairing (Advanced) */}
      <section className="rounded-3xl border border-border-warm bg-surface p-6 shadow-xs">
        <button
          type="button"
          onClick={() => setShowPairingAdvanced((v) => !v)}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
            <KeyRound className="h-5 w-5 text-saffron-brand" />
            <span>{pickText(UI_COPY.devicePairingHeading, language)}</span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-ink-muted transition-transform ${
              showPairingAdvanced ? "rotate-180" : ""
            }`}
          />
        </button>

        {showPairingAdvanced && (
          <div className="mt-4 space-y-4 border-t border-border-warm pt-4">
            <p className="text-xs leading-relaxed text-ink-secondary">
              {pickText(UI_COPY.devicePairingDesc, language)}
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await generateDeviceToken(deviceLabel || undefined);
                setDeviceLabel("");
              }}
              className="flex flex-wrap gap-2"
            >
              <input
                type="text"
                value={deviceLabel}
                onChange={(e) => setDeviceLabel(e.target.value)}
                placeholder="Phone label (e.g. Android Phone)"
                className="h-10 flex-1 rounded-xl border border-border-warm bg-canvas px-3 text-xs text-ink focus:border-indigo-brand focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-1 rounded-xl bg-indigo-brand px-4 text-xs font-bold text-white hover:bg-indigo-soft"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>{pickText(UI_COPY.generateDeviceBtn, language)}</span>
              </button>
            </form>

            {deviceTokens.length > 0 && (
              <ul className="space-y-2">
                {deviceTokens.map((dt) => (
                  <li
                    key={dt.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-border-warm bg-canvas px-3.5 py-2.5"
                  >
                    <div>
                      <div className="font-mono text-sm font-extrabold text-indigo-brand">
                        {dt.pairingCode}
                      </div>
                      <div className="text-[11px] text-ink-secondary">
                        {dt.deviceLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteDeviceToken(dt.id)}
                      aria-label="Revoke device token"
                      className="rounded-lg p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Privacy Policy & Permanent Account Deletion (Google Play Requirement) */}
      <section className="rounded-3xl border border-border-warm bg-surface p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-indigo-brand">
              <FileCheck2 className="h-5 w-5 text-saffron-brand" />
              <span>
                {language === "hi"
                  ? "गोपनीयता नीति और डेटा सुरक्षा"
                  : language === "mr"
                    ? "गोपनीयता धोरण आणि डेटा सुरक्षा"
                    : "Privacy Policy & Data Safety"}
              </span>
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-ink-secondary">
              {language === "hi"
                ? "देखें कि कौन सा डेटा निजी रहता है, परिवार लिंक कैसे काम करता है और अपनी फ़ाइलें कैसे प्रबंधित करें।"
                : language === "mr"
                  ? "कोणता डेटा खाजगी राहतो, कुटुंब जोडणी कशी काम करते आणि तुमच्या फाइल्स कशा व्यवस्थापित कराव्यात ते पहा."
                  : "Review how Dekh-Rekh keeps private messages off external servers, manages private Scan Vault storage, and handles family permissions."}
            </p>
          </div>
          <Link
            href="/privacy"
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-border-warm bg-canvas px-4 text-xs font-bold text-indigo-brand hover:bg-subtle"
          >
            {language === "hi"
              ? "गोपनीयता नीति पढ़ें"
              : language === "mr"
                ? "गोपनीयता धोरण पहा"
                : "Read Privacy Policy"}
          </Link>
        </div>
      </section>

      <section className="rounded-3xl border-2 border-red-200 bg-red-50/40 p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-red-900">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              <span>
                {language === "hi"
                  ? "स्थायी खाता हटाना"
                  : language === "mr"
                    ? "कायमस्वरूपी खाते हटवा"
                    : "Permanent Account Deletion"}
              </span>
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-red-900/85">
              {language === "hi"
                ? "आपका खाता, परिवार लिंक, सुरक्षा बॉट चैट, Gmail टोकन और वॉल्ट फ़ाइलें तुरंत स्थायी रूप से हटा दी जाएंगी।"
                : language === "mr"
                  ? "तुमचे खाते, कुटुंब जोडण्या, सुरक्षा बॉट चॅट, Gmail टोकन आणि वॉल्ट फाइल्स कायमस्वरूपी हटवल्या जातील."
                  : "Immediately and permanently deletes your profile, family links, Safety Bot chat history, Gmail connection, alert logs, and stored Scan Vault files."}
            </p>
          </div>
          {!deleteOpen && (
            <button
              type="button"
              onClick={() => {
                setDeleteConfirmText("");
                setDeleteError(null);
                setDeleteOpen(true);
              }}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-white px-4 text-xs font-extrabold text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>
                {language === "hi"
                  ? "खाता हटाएं"
                  : language === "mr"
                    ? "खाते हटवा"
                    : "Delete Account"}
              </span>
            </button>
          )}
        </div>

        {deleteOpen && (
          <form
            onSubmit={handleDeleteAccount}
            className="mt-4 space-y-3 border-t border-red-200 pt-4"
          >
            {deleteError && (
              <div className="rounded-xl border border-red-300 bg-white px-3 py-2 text-xs font-semibold text-red-800">
                {deleteError}
              </div>
            )}
            <label
              htmlFor="delete-account-confirm"
              className="block text-xs font-bold text-red-950"
            >
              Type <code className="rounded bg-white px-1.5 py-0.5 font-mono">DELETE</code> to permanently erase your account ({profile?.email}):
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="delete-account-confirm"
                type="text"
                required
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="h-10 min-w-48 flex-1 rounded-xl border border-red-300 bg-white px-3 font-mono text-xs font-bold text-red-900 focus:border-red-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={
                  deletingAccount ||
                  deleteConfirmText.trim().toUpperCase() !== "DELETE"
                }
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-red-700 px-4 text-xs font-extrabold text-white hover:bg-red-800 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>
                  {deletingAccount
                    ? "Deleting Forever..."
                    : "Delete My Account Forever"}
                </span>
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeleteOpen(false)}
                className="h-10 rounded-xl border border-border-warm bg-white px-3.5 text-xs font-bold text-ink-secondary hover:bg-subtle"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
