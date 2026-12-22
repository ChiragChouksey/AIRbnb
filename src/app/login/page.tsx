import Link from "next/link";

export const metadata = { title: "Sign in — SpareBay" };

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-5">
      <div className="w-full max-w-md">
        <Link href="/" className="text-2xl font-extrabold tracking-tight">
          Spare<span className="text-brand">Bay</span>
        </Link>
        <div className="mt-8 rounded-3xl border border-line bg-card p-8 shadow-lift">
          <h1 className="text-2xl font-extrabold">Welcome back</h1>
          <p className="mt-1 text-sm text-ink/60">
            Sign in to manage bookings, listings and payouts.
          </p>

          <form className="mt-6 space-y-4">
            <label className="block text-xs font-bold tracking-wide text-ink/60 uppercase">
              Email
              <input
                type="email"
                required
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-xl border border-line bg-bg px-4 py-3 text-sm focus:border-brand focus:outline-none"
              />
            </label>
            <label className="block text-xs font-bold tracking-wide text-ink/60 uppercase">
              Password
              <input
                type="password"
                required
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-xl border border-line bg-bg px-4 py-3 text-sm focus:border-brand focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled
              title="Authentication is not enabled yet"
              className="w-full cursor-not-allowed rounded-xl bg-brand/40 px-5 py-3.5 font-extrabold text-card"
            >
              Sign in
            </button>
          </form>

          <p className="mt-5 rounded-xl bg-accent/10 px-4 py-3 text-xs leading-relaxed text-ink/60">
            <strong className="text-ink">Preview build:</strong> authentication
            isn&apos;t wired up yet — it arrives with Supabase Auth in Phase 2.
            The marketplace, booking demo and owner dashboard all work without
            an account.
          </p>

          <div className="mt-5 flex items-center justify-between text-sm">
            <Link href="/" className="font-bold text-brand hover:underline">
              ← Back to site
            </Link>
            <Link href="/owner" className="font-bold text-ink/60 hover:text-ink">
              Owner dashboard →
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
