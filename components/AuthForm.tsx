"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "signup";

export default function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
        },
      });
      setLoading(false);
      if (error) {
        setError(error.message);
        return;
      }
      // Supabase returns a decoy user with no identities when the email is
      // already registered — surface that instead of silently "succeeding".
      if (data.user && data.user.identities?.length === 0) {
        setError("That email is already registered. Try signing in instead.");
        return;
      }
      // If a session came back, email confirmation is turned off in Supabase —
      // the account is ready now, so go straight into setup.
      if (data.session) {
        router.push("/onboarding");
        router.refresh();
        return;
      }
      // Otherwise Supabase is set to require confirmation first.
      setSent(true);
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);
    if (error) {
      setError(
        error.message === "Invalid login credentials"
          ? "That email and password don't match."
          : error.message
      );
      return;
    }
    router.push("/app");
    router.refresh();
  }

  if (sent) {
    return (
      <div className="animate-fade-up text-center">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none">
            <path
              d="M4 7l8 5 8-5M4 7v10a1 1 0 001 1h14a1 1 0 001-1V7M4 7a1 1 0 011-1h14a1 1 0 011 1"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <h1 className="font-display text-2xl font-semibold text-ink">
          Check your inbox
        </h1>
        <p className="mx-auto mt-2 max-w-xs text-[0.95rem] leading-relaxed text-muted">
          We sent a confirmation link to{" "}
          <span className="font-medium text-ink">{email}</span>. Open it to
          finish setting up your account.
        </p>
        <p className="mt-6 text-sm text-muted">
          Wrong address?{" "}
          <button
            onClick={() => setSent(false)}
            className="font-medium text-accent underline-offset-2 hover:underline"
          >
            Go back
          </button>
        </p>
      </div>
    );
  }

  return (
    <div className="animate-fade-up">
      <div className="mb-8">
        <h1 className="font-display text-[1.75rem] font-semibold leading-tight text-ink">
          {mode === "login" ? "Welcome back" : "Create your account"}
        </h1>
        <p className="mt-1.5 text-[0.95rem] text-muted">
          {mode === "login"
            ? "Sign in to pick up where you left off."
            : "It takes about a minute. No credit card, nothing to install."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
          placeholder="you@example.com"
          required
        />
        <Field
          label="Password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          value={password}
          onChange={setPassword}
          placeholder={mode === "signup" ? "At least 6 characters" : "••••••••"}
          minLength={6}
          required
        />

        {error && (
          <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-2 flex h-11 w-full items-center justify-center rounded-xl bg-accent text-[0.95rem] font-semibold text-accent-fg shadow-sm transition hover:bg-accent-hover disabled:opacity-60"
        >
          {loading
            ? "One moment…"
            : mode === "login"
              ? "Sign in"
              : "Create account"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {mode === "login" ? (
          <>
            New to Harbor?{" "}
            <Link
              href="/signup"
              className="font-medium text-accent underline-offset-2 hover:underline"
            >
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-accent underline-offset-2 hover:underline"
            >
              Sign in
            </Link>
          </>
        )}
      </p>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  ...rest
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[0.8rem] font-medium text-ink">
        {label}
      </span>
      <input
        {...rest}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-[0.95rem] text-ink placeholder:text-muted/70 transition focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/10"
      />
    </label>
  );
}
