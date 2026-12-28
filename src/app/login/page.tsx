"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Lock, Mail } from "lucide-react";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { AUTH_COPY, pickText } from "@/data/translations";
import { createClient } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { language } = useUnityVault();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const accountDeleted = searchParams.get("deleted") === "1";

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMsg(error.message);
        setSubmitting(false);
        return;
      }

      const nextPath = searchParams.get("next") || "/";
      router.push(nextPath.startsWith("/") ? nextPath : "/");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Sign in failed");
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
            {pickText(AUTH_COPY.loginTitle, language)}
          </h1>
          <p className="text-sm text-ink-secondary">
            {pickText(AUTH_COPY.loginSubtitle, language)}
          </p>
        </div>

        {accountDeleted && !errorMsg && (
          <div
            role="status"
            className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
          >
            Your Dekh-Rekh account and all stored data were permanently deleted.
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-secondary"
            >
              {pickText(AUTH_COPY.emailLabel, language)}
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-ink-muted" />
              <input
                id="login-email"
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
              htmlFor="login-password"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-secondary"
            >
              {pickText(AUTH_COPY.passwordLabel, language)}
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-ink-muted" />
              <input
                id="login-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full rounded-xl border border-border-warm bg-canvas pr-4 pl-10 text-sm text-ink focus:border-indigo-brand focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-brand px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-indigo-soft disabled:opacity-60"
          >
            <span>
              {submitting ? "..." : pickText(AUTH_COPY.loginButton, language)}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-6 border-t border-border-warm pt-4 text-center text-sm text-ink-secondary">
          {pickText(AUTH_COPY.noAccountPrompt, language)}{" "}
          <Link
            href="/signup"
            className="font-bold text-indigo-brand underline underline-offset-4 hover:text-saffron-brand"
          >
            {pickText(AUTH_COPY.goToSignup, language)}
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

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-ink-secondary">
          Loading...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
