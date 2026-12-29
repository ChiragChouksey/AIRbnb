"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

type Mode = "signin" | "signup" | "verify" | "forgot" | "reset";

export default function LoginPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [authEnabled, setAuthEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((d) => setAuthEnabled(d.enabled === true))
      .catch(() => setAuthEnabled(false));
  }, []);

  useEffect(() => {
    if (session?.user) router.replace("/");
  }, [session, router]);

  async function run(fn: () => Promise<{ error?: { message?: string } | null }>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fn();
      if (res?.error) setError(res.error.message ?? "Something went wrong");
      return res;
    } catch {
      setError("Network error — please try again");
    } finally {
      setBusy(false);
    }
  }

  async function onSignin(e: React.FormEvent) {
    e.preventDefault();
    await run(() => authClient.signIn.email({ email, password }));
  }

  async function onSignup(e: React.FormEvent) {
    e.preventDefault();
    const res = await run(() =>
      authClient.signUp.email({ email, password, name: name || email.split("@")[0] })
    );
    if (res && !res.error) {
      setMode("verify");
      setNotice("We emailed you a 6-digit verification code.");
    }
  }

  async function onVerify(e: React.FormEvent) {
    e.preventDefault();
    const res = await run(() =>
      authClient.emailOtp.verifyEmail({ email, otp })
    );
    if (res && !res.error) {
      setNotice("Email verified — signing you in…");
      await authClient.signIn.email({ email, password });
    }
  }

  async function onForgot(e: React.FormEvent) {
    e.preventDefault();
    const res = await run(() =>
      authClient.emailOtp.sendVerificationOtp({ email, type: "forget-password" })
    );
    if (res && !res.error) {
      setMode("reset");
      setNotice("Reset code sent — check your inbox.");
    }
  }

  async function onReset(e: React.FormEvent) {
    e.preventDefault();
    const res = await run(() =>
      authClient.emailOtp.resetPassword({ email, otp, password: newPassword })
    );
    if (res && !res.error) {
      setMode("signin");
      setNotice("Password updated — sign in with your new password.");
      setPassword("");
    }
  }

  const input =
    "mt-1.5 w-full rounded-xl border border-line bg-bg px-4 py-3 text-sm focus:border-brand focus:outline-none";
  const label = "block text-xs font-bold tracking-wide text-ink/60 uppercase";

  if (isPending) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg">
        <p className="font-extrabold text-ink/60">Loading…</p>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-5">
      <div className="w-full max-w-md">
        <Link href="/" className="text-2xl font-extrabold tracking-tight">
          Spare<span className="text-brand">Bay</span>
        </Link>
        <div className="mt-8 rounded-3xl border border-line bg-card p-8 shadow-lift">
          <h1 className="text-2xl font-extrabold">
            {mode === "signin" && "Welcome back"}
            {mode === "signup" && "Create your account"}
            {mode === "verify" && "Check your email"}
            {mode === "forgot" && "Reset password"}
            {mode === "reset" && "Set a new password"}
          </h1>
          <p className="mt-1 text-sm text-ink/60">
            {mode === "signin" && "Sign in to manage bookings, listings and rewards."}
            {mode === "signup" && "Drivers book parking; owners list spaces. One account, role assigned server-side."}
            {mode === "verify" && `Enter the 6-digit code we sent to ${email}.`}
            {mode === "forgot" && "We'll email you a reset code."}
            {mode === "reset" && "Enter the code from your email and choose a new password."}
          </p>

          {authEnabled === false && (
            <p className="mt-4 rounded-xl border border-accent/50 bg-accent/10 px-4 py-3 text-xs text-ink/70">
              <strong>Accounts aren&apos;t configured on this deployment yet.</strong>{" "}
              The marketplace demo works without signing in — add{" "}
              <code className="font-mono">DATABASE_URL</code>,{" "}
              <code className="font-mono">BETTER_AUTH_SECRET</code> and{" "}
              <code className="font-mono">RESEND_API_KEY</code> to enable real auth.
            </p>
          )}

          {error && (
            <p className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-600">
              {error}
            </p>
          )}
          {notice && (
            <p className="mt-4 rounded-xl border border-free/40 bg-free/10 px-4 py-3 text-sm font-semibold text-free">
              {notice}
            </p>
          )}

          {mode === "signin" && (
            <form onSubmit={onSignin} className="mt-6 space-y-4">
              <label className={label}>Email
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={input} placeholder="you@example.com" />
              </label>
              <label className={label}>Password
                <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className={input} placeholder="••••••••" />
              </label>
              <button disabled={busy || authEnabled === false} className="w-full rounded-xl bg-brand px-5 py-3.5 font-extrabold text-card transition-colors hover:brightness-110 disabled:opacity-50">
                {busy ? "Signing in…" : "Sign in"}
              </button>
              <div className="flex justify-between text-sm">
                <button type="button" onClick={() => setMode("forgot")} className="font-bold text-ink/60 hover:text-ink">Forgot password?</button>
                <button type="button" onClick={() => setMode("signup")} className="font-bold text-brand hover:underline">Create account</button>
              </div>
            </form>
          )}

          {mode === "signup" && (
            <form onSubmit={onSignup} className="mt-6 space-y-4">
              <label className={label}>Full name
                <input required value={name} onChange={(e) => setName(e.target.value)} className={input} placeholder="Chirag Chouksey" />
              </label>
              <label className={label}>Email
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={input} placeholder="you@example.com" />
              </label>
              <label className={label}>Password <span className="normal-case text-ink/50">(min 8 chars)</span>
                <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className={input} placeholder="••••••••" />
              </label>
              <button disabled={busy || authEnabled === false} className="w-full rounded-xl bg-brand px-5 py-3.5 font-extrabold text-card transition-colors hover:brightness-110 disabled:opacity-50">
                {busy ? "Creating account…" : "Sign up"}
              </button>
              <p className="text-center text-sm">
                <button type="button" onClick={() => setMode("signin")} className="font-bold text-ink/60 hover:text-ink">Already have an account? Sign in</button>
              </p>
            </form>
          )}

          {mode === "verify" && (
            <form onSubmit={onVerify} className="mt-6 space-y-4">
              <label className={label}>Verification code
                <input inputMode="numeric" required pattern="\d{6}" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} className={`${input} text-center text-2xl font-extrabold tracking-[0.5em]`} placeholder="000000" />
              </label>
              <button disabled={busy} className="w-full rounded-xl bg-brand px-5 py-3.5 font-extrabold text-card transition-colors hover:brightness-110 disabled:opacity-50">
                {busy ? "Verifying…" : "Verify email"}
              </button>
              <div className="flex justify-between text-sm">
                <button type="button" onClick={() => authClient.emailOtp.sendVerificationOtp({ email, type: "email-verification" }).then(() => setNotice("Code resent."))} className="font-bold text-brand hover:underline">Resend code</button>
                <button type="button" onClick={() => setMode("signin")} className="font-bold text-ink/60 hover:text-ink">Back to sign in</button>
              </div>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={onForgot} className="mt-6 space-y-4">
              <label className={label}>Email
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={input} placeholder="you@example.com" />
              </label>
              <button disabled={busy || authEnabled === false} className="w-full rounded-xl bg-brand px-5 py-3.5 font-extrabold text-card transition-colors hover:brightness-110 disabled:opacity-50">
                {busy ? "Sending…" : "Send reset code"}
              </button>
              <p className="text-center text-sm">
                <button type="button" onClick={() => setMode("signin")} className="font-bold text-ink/60 hover:text-ink">← Back to sign in</button>
              </p>
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={onReset} className="mt-6 space-y-4">
              <label className={label}>Reset code
                <input inputMode="numeric" required pattern="\d{6}" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} className={`${input} text-center text-xl font-extrabold tracking-[0.4em]`} placeholder="000000" />
              </label>
              <label className={label}>New password
                <input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={input} placeholder="••••••••" />
              </label>
              <button disabled={busy} className="w-full rounded-xl bg-brand px-5 py-3.5 font-extrabold text-card transition-colors hover:brightness-110 disabled:opacity-50">
                {busy ? "Updating…" : "Update password"}
              </button>
            </form>
          )}

          <div className="mt-5 flex items-center justify-between text-sm">
            <Link href="/" className="font-bold text-brand hover:underline">← Back to site</Link>
            <Link href="/owner" className="font-bold text-ink/60 hover:text-ink">Owner dashboard →</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
