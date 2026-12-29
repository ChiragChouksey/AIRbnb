"use client";

import { useAccountData, fmtDateTime } from "@/lib/useAccountData";

export function NotificationsPanel() {
  const { notifications, loading, error, markAllRead, markRead } = useAccountData();
  const unread = notifications.filter((n) => !n.read).length;

  if (loading) return <p className="font-extrabold text-ink/60">Loading notifications…</p>;
  if (error) return <p className="font-bold text-red-500">{error}</p>;

  return (
    <section className="rounded-2xl border border-line bg-card p-6 shadow-card">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-extrabold">Notifications</h2>
          <p className="text-xs text-ink/60">{unread} unread</p>
        </div>
        {unread > 0 && (
          <button onClick={markAllRead} className="text-xs font-extrabold text-brand hover:underline">
            Mark all read
          </button>
        )}
      </div>
      {notifications.length === 0 ? (
        <p className="mt-4 text-sm text-ink/60">No notifications yet — booking updates, payments and rewards will appear here.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {notifications.map((n) => (
            <li key={n.id}>
              <button
                onClick={() => !n.read && markRead(n.id)}
                className={`w-full rounded-xl border px-4 py-3 text-left transition ${
                  n.read ? "border-line/60 opacity-70" : "border-brand/40 bg-brand/5"
                }`}
              >
                <p className="text-sm font-bold">{n.title}</p>
                {n.body && <p className="mt-0.5 text-xs text-ink/60">{n.body}</p>}
                <p className="mt-1 text-[10px] font-bold tracking-wide text-ink/50 uppercase">{fmtDateTime(n.createdAt)}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
