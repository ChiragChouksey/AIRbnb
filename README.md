# SpareBay

Parking-space sharing marketplace — cinematic 3D city hero, driver marketplace,
owner dashboard, driver dashboard, booking-count loyalty discounts (80/20
post-discount revenue split), milestone gift vouchers, and a protected admin
console (users, roles, bookings, payments, platform revenue).

## Stack

- **Next.js 16** (App Router, Cache Components) · React 19 · TypeScript · Tailwind 4
- **3D**: Three.js + React Three Fiber + Drei
- **Database**: Neon PostgreSQL via `postgres.js` + **Drizzle ORM**
- **Auth**: Better Auth (email + password, email-OTP verification, sessions)
- **Email**: Resend (OTP, booking, payment, voucher notifications)
- **Payments**: Razorpay (orders, signature verification, webhooks)
- **Tests**: Vitest (`npm test`) — pricing split, loyalty cycle, milestones

## Modes

The app runs in **demo mode** when `DATABASE_URL` is not set — listings, bookings,
rewards and dashboards use localStorage + seed data, clearly labelled "demo".

With `DATABASE_URL` + auth/email/payment env vars set, the same UI switches to
**live mode**: real accounts, OTP email verification, DB-backed listings,
transactional bookings with overlap protection, Razorpay checkout, and
DB-backed loyalty/voucher tracking.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in values
```

### 1. Neon database

1. Create a project at [neon.tech](https://neon.tech) → copy the **pooled**
   connection string into `DATABASE_URL`.
2. Apply migrations:

   ```bash
   npm run db:migrate    # or: npx drizzle-kit push for quick dev setup
   ```

   `drizzle/0001_seed_and_constraints.sql` seeds the loyalty config, milestone
   rules and adds the booking-overlap exclusion constraint.

3. Import the demo catalogue (optional, dev only):

   ```bash
   curl -X POST http://localhost:3000/api/admin/seed \
     -H "x-seed-secret: $SEED_SECRET"
   ```

### 2. Auth (Better Auth)

- `BETTER_AUTH_SECRET` — `openssl rand -base64 32`
- `BETTER_AUTH_URL` — public URL (Vercel sets this automatically)
- Sign-up creates a `driver` profile. Promote to `owner`/`admin` in the DB:
  `update profiles set role='owner' where user_id='…'`

### 3. Email (Resend)

- `RESEND_API_KEY` + `EMAIL_FROM` (verified domain).
- `RESEND_WEBHOOK_SECRET` — Resend → Webhooks → `https://<domain>/api/email/webhook`,
  events `email.delivered/bounced/complained/failed` — updates the
  `email_logs` delivery status.
- Without these, OTP/notification emails are logged server-side (`[email:dev]`)
  and reported as not sent — nothing is faked.

### 4. Razorpay

- `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` — API credentials.
- `RAZORPAY_WEBHOOK_SECRET` — set in Razorpay dashboard → Webhooks →
  `https://<your-domain>/api/payments/razorpay/webhook`, events
  `payment.captured` + `payment.failed`.
- Without keys, checkout runs in labelled **sandbox mode** (booking confirms,
  no real payment).

## Booking & loyalty flow (live mode)

1. `POST /api/bookings` → server validates availability/hours, locks the
   listing row, checks overlap (transaction + Postgres exclusion constraint),
   computes price server-side (owner charge + markup − loyalty discount),
   creates a `pending` booking and a Razorpay order.
2. Razorpay Checkout.js collects payment → `POST /api/payments/razorpay/verify`
   validates the HMAC signature → booking `confirmed` + emails sent.
   The webhook is the authoritative backstop and is idempotent.
3. Owner marks complete → `POST /api/bookings/[id]/complete` runs one
   transaction: status → completed, loyalty counter +1 (unique per booking),
   commission ledger entry, milestone voucher issuance (PK-deduped),
   notifications + voucher email.
4. Pricing: owner charge + 25% markup = gross → loyalty discount → customer
   pays → **80% owner / 20% SpareBay** split of the collected amount.
5. Owner payouts are NOT automatic — admin scans `/api/admin/settlements`
   for eligible bookings and tracks pending → processing → settled with
   bank references in `/admin`.

Only `completed` bookings advance the 10-position loyalty cycle
(25% off at positions 4–5, 50% at 9–10). Owner payout always equals the
owner's base charge — discounts are funded from platform margin.

## Project layout

```
src/
  app/            pages + API routes (auth, listings, bookings, payments, rewards, admin)
  components/     UI (Marketplace, ListSpace, OwnerDashboard, RewardsDashboard, 3D city)
  db/             Drizzle schema + Neon client
  lib/            domain logic — pricing, rewards, booking (client demo) + server/ services
  lib/payments/   Razorpay server + checkout.js client
  lib/server/     config, pricing, bookings (tx), listings, rewards queries
drizzle/          generated SQL migrations
```

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `lint` | Production build / ESLint |
| `npm run db:generate` | Regenerate SQL migrations from schema |
| `npm run db:migrate` | Apply migrations to DATABASE_URL |
| `npm run db:push` | Push schema directly (dev shortcut) |
