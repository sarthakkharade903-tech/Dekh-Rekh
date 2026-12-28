"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock, Mail, User } from "lucide-react";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { AUTH_COPY, LANGUAGE_LABELS, pickText } from "@/data/translations";
import { createClient } from "@/lib/supabase/client";
import type { Language } from "@/types/unityvault";

const LANGUAGES: Language[] = ["en", "hi", "mr"];

export default function SignupPage() {
  const router = useRouter();
  const { language, setLanguage } = useUnityVault();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [preferredLang, setPreferredLang] = useState<Language>(language);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            preferred_lang: preferredLang,
          },
        },
      });

      if (error) {
        setErrorMsg(error.message);
        setSubmitting(false);
        return;
      }

      if (!data.session) {
        setInfoMsg(
          "Account created! Check your email to confirm, or turn off Confirm Email in Supabase Auth settings and sign in."
        );
        setSubmitting(false);
        return;
      }

      setLanguage(preferredLang);
      router.push("/");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Sign up failed");
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-110px)] max-w-md flex-col justify-center px-4 py-10">
      <div className="relative overflow-hidden rounded-3xl border border-amber-200 bg-white p-7 shadow-lg sm:p-8">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-saffron-brand via-saffron-bright to-indigo-brand"
        />
        <div className="space-y-1.5">
          <h1 className="text-2xl font-extrabold text-indigo-brand">
            {pickText(AUTH_COPY.signupTitle, language)}
          </h1>
          <p className="text-sm text-ink-secondary">
            {pickText(AUTH_COPY.signupSubtitle, language)}
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            {errorMsg}
          </div>
        )}

        {infoMsg && (
          <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950">
            {infoMsg}
          </div>
        )}

        <form onSubmit={handleSignup} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="signup-name"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-secondary"
            >
              {pickText(AUTH_COPY.fullNameLabel, language)}
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-ink-muted" />
              <input
                id="signup-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={pickText(AUTH_COPY.fullNamePlaceholder, language)}
                className="h-11 w-full rounded-xl border border-border-warm bg-canvas pr-4 pl-10 text-sm text-ink focus:border-indigo-brand focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-secondary"
            >
              {pickText(AUTH_COPY.emailLabel, language)}
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-ink-muted" />
              <input
                id="signup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="h-11 w-full rounded-xl border border-border-warm bg-canvas pr-4 pl-10 text-sm text-ink focus:border-indigo-brand focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="signup-password"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-secondary"
            >
              {pickText(AUTH_COPY.passwordLabel, language)}
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-ink-muted" />
              <input
                id="signup-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={pickText(AUTH_COPY.passwordMinPlaceholder, language)}
                aria-describedby="signup-password-hint"
                className="h-11 w-full rounded-xl border border-border-warm bg-canvas pr-4 pl-10 text-sm text-ink focus:border-indigo-brand focus:outline-none"
              />
            </div>
            <p
              id="signup-password-hint"
              className="mt-1 text-xs text-ink-muted"
            >
              {pickText(AUTH_COPY.passwordRequirementHint, language)}
            </p>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-secondary">
              {pickText(AUTH_COPY.preferredLangLabel, language)}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => {
                    setPreferredLang(lang);
                    setLanguage(lang);
                  }}
                  className={`h-10 rounded-xl border text-xs font-bold transition-colors ${
                    preferredLang === lang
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
            disabled={submitting}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-brand px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-indigo-soft disabled:opacity-60"
          >
            <span>
              {submitting ? "..." : pickText(AUTH_COPY.signupButton, language)}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-6 border-t border-border-warm pt-4 text-center text-sm text-ink-secondary">
          {pickText(AUTH_COPY.hasAccountPrompt, language)}{" "}
          <Link
            href="/login"
            className="font-bold text-indigo-brand underline underline-offset-4 hover:text-saffron-brand"
          >
            {pickText(AUTH_COPY.goToLogin, language)}
          </Link>
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-ink-muted">
        {pickText(AUTH_COPY.privacyFooter, language)}{" "}
        <Link
          href="/privacy"
          className="font-bold text-indigo-brand underline underline-offset-4 hover:text-saffron-brand"
        >
          {pickText(AUTH_COPY.privacyPolicyLink, language)}
        </Link>
      </p>
    </div>
  );
}
