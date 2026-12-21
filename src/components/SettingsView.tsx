"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  User,
} from "lucide-react";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { LANGUAGE_LABELS, pickText, UI_COPY } from "@/data/translations";
import { createClient } from "@/lib/supabase/client";
import type { Language } from "@/types/unityvault";

const LANGUAGES: Language[] = ["en", "hi", "mr"];

export function SettingsView() {
  const { profile, language, setLanguage, updateDisplayName, signOut } =
    useUnityVault();

  const [nameInput, setNameInput] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [updatingPass, setUpdatingPass] = useState(false);
  const [passFeedback, setPassFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const effectiveName = nameInput ?? profile?.fullName ?? "";

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveName.trim()) return;
    setSavingName(true);
    await updateDisplayName(effectiveName.trim());
    setNameInput(null);
    setSavingName(false);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassFeedback(null);

    if (newPassword.length < 6) {
      setPassFeedback({
        type: "error",
        message: "Password must be at least 6 characters.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPassFeedback({
        type: "error",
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
        setPassFeedback({ type: "error", message: error.message });
      } else {
        setNewPassword("");
        setConfirmPassword("");
        setPassFeedback({
          type: "success",
          message: pickText(UI_COPY.passwordUpdatedMsg, language),
        });
      }
    } catch (err) {
      setPassFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Could not update password.",
      });
    } finally {
      setUpdatingPass(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 pb-20 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-sm font-bold text-ink-secondary hover:bg-subtle hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{pickText(UI_COPY.backToShield, language)}</span>
        </Link>

        <button
          type="button"
          onClick={() => void signOut()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-xs font-bold text-ink-secondary hover:bg-subtle hover:text-ink"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{pickText(UI_COPY.signOutBtn, language)}</span>
        </button>
      </div>

      {/* Header */}
      <section className="rounded-3xl bg-gradient-to-br from-indigo-brand via-indigo-brand to-indigo-soft p-6 text-white shadow-lg sm:p-7">
        <h1 className="text-2xl font-extrabold sm:text-3xl">
          {pickText(UI_COPY.settingsTitle, language)}
        </h1>
        <p className="mt-1.5 text-sm text-indigo-100">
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
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 characters"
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
                onChange={(e) => setConfirmPassword(e.target.value)}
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
    </div>
  );
}
