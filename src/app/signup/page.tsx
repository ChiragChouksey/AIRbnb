"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

type Mode = "form" | "verify";

export default function SignupPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [mode, setMode] = useState<Mode>("form");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [consent, setConsent] = useState(false);
  const [otp, setOtp] = useState("");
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
    if (session?.user) router.replace("/onboarding");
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

  async function onSignup(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) { setError("Passwords don't match"); return; }
    if (!consent) { setError("Please accept the Terms and Privacy Policy"); return; }
    const res = await run(() =>
      authClient.signUp.email({ email, password, name: name.trim() || email.split("@")[0] })
    );
    if (res && !res.error) {
      setMode("verify");
      setNotice("We emailed you a 6-digit verification code — enter it to activate your account.");
    }
  }

  async function onVerify(e: React.FormEvent) {
    e.preventDefault();
    const res = await run(() => authClient.emailOtp.verifyEmail({ email, otp }));
    if (res && !res.error) {
      setNotice("Email verified — signing you in…");
      await authClient.signIn.email({ email, password });
      router.replace("/onboarding");
    }
  }

  const input = "mt-1.5 w-full rounded-xl border border-line bg-bg px-4 py-3 text-sm focus:border-brand focus:outline-none";
  const label = "block text-xs font-bold tracking-wide text-ink/60 uppercase";

  if (isPending) {
    return <main className="flex min-h-screen items-center justify-center bg-bg"><p className="font-extrabold text-ink/60">Loading…</p></main>;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-5 py-12">
      <div className="w-full max-w-md">
        <Link href="/" className="text-2xl font-extrabold tracking-tight">Spare<span className="text-brand">Bay</span></Link>
        <div className="mt-8 rounded-3xl border border-line bg-card p-8 shadow-lift">
          <h1 className="text-2xl font-extrabold">
            {mode === "form" ? "Create your account" : "Check your email"}
          </h1>
          <p className="mt-1 text-sm text-ink/60">
            {mode === "form"
              ? "One account for both experiences — park smarter and earn from your space."
              : `Enter the 6-digit code we sent to ${email}.`}
          </p>

          {authEnabled === false && (
            <p className="mt-4 rounded-xl border border-accent/50 bg-accent/10 px-4 py-3 text-xs text-ink/70">
              <strong>Accounts aren&apos;t configured on this deployment yet.</strong> The marketplace demo works without signing in.
            </p>
          )}
          {error && <p className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-600">{error}</p>}
          {notice && <p className="mt-4 rounded-xl border border-free/40 bg-free/10 px-4 py-3 text-sm font-semibold text-free">{notice}</p>}

          {mode === "form" && (
            <form onSubmit={onSignup} className="mt-6 space-y-4">
              <label className={label}>Full name
                <input required value={name} onChange={(e) => setName(e.target.value)} className={input} placeholder="Chirag Chouksey" />
              </label>
              <label className={label}>Email
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={input} placeholder="you@example.com" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className={label}>Password <span className="normal-case text-ink/50">(min 8)</span>
                  <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className={input} placeholder="••••••••" />
                </label>
                <label className={label}>Confirm
                  <input type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} placeholder="••••••••" />
                </label>
              </div>
              <label className="flex items-start gap-3 text-xs text-ink/60">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#f59e0b]" />
                <span>I agree to the <Link href="/terms" className="font-bold text-brand hover:underline">Terms</Link> and <Link href="/privacy" className="font-bold text-brand hover:underline">Privacy Policy</Link>, and I&apos;m 18 or older.</span>
              </label>
              <button disabled={busy || authEnabled === false} className="w-full rounded-xl bg-brand px-5 py-3.5 font-extrabold text-card transition-colors hover:brightness-110 disabled:opacity-50">
                {busy ? "Creating account…" : "Create account"}
              </button>
              <p className="text-center text-sm">
                <Link href="/login" className="font-bold text-ink/60 hover:text-ink">Already have an account? Sign in</Link>
              </p>
            </form>
          )}

          {mode === "verify" && (
            <form onSubmit={onVerify} className="mt-6 space-y-4">
              <label className={label}>Verification code
                <input inputMode="numeric" required pattern="\d{6}" maxLength={6} value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  className={`${input} text-center text-2xl font-extrabold tracking-[0.5em]`} placeholder="000000" />
              </label>
              <button disabled={busy} className="w-full rounded-xl bg-brand px-5 py-3.5 font-extrabold text-card transition-colors hover:brightness-110 disabled:opacity-50">
                {busy ? "Verifying…" : "Verify & continue"}
              </button>
              <div className="flex justify-between text-sm">
                <button type="button" onClick={() => authClient.emailOtp.sendVerificationOtp({ email, type: "email-verification" }).then(() => setNotice("Code resent."))} className="font-bold text-brand hover:underline">Resend code</button>
                <button type="button" onClick={() => setMode("form")} className="font-bold text-ink/60 hover:text-ink">Back</button>
              </div>
            </form>
          )}

          <div className="mt-5 flex items-center justify-between text-sm">
            <Link href="/" className="font-bold text-brand hover:underline">← Back to site</Link>
            <Link href="/login" className="font-bold text-ink/60 hover:text-ink">Sign in →</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
