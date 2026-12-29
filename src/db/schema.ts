import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  numeric,
  jsonb,
  uuid,
  primaryKey,
  uniqueIndex,
  index,
  pgEnum,
} from "drizzle-orm/pg-core";

/* ══════════════ Better Auth core tables ══════════════ */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Email OTP + verification tokens (better-auth `verification` table) */
export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

/* ══════════════ Domain enums ══════════════ */

export const userRoleEnum = pgEnum("user_role", ["driver", "owner", "admin"]);
export const spaceTypeEnum = pgEnum("space_type", [
  "garage", "driveway", "lot", "street", "basement", "rooftop",
]);
export const vehicleTypeEnum = pgEnum("vehicle_type", [
  "car", "two-wheeler", "ev", "accessible",
]);
export const spotSizeEnum = pgEnum("spot_size", ["compact", "standard", "large"]);
export const listingStatusEnum = pgEnum("listing_status", ["live", "paused", "draft"]);
export const bookingStatusEnum = pgEnum("booking_status", [
  "pending", "confirmed", "completed", "cancelled", "declined", "expired",
]);
export const paymentStatusEnum = pgEnum("payment_status", [
  "created", "authorized", "captured", "failed", "refunded",
]);
export const voucherStatusEnum = pgEnum("voucher_status", [
  "active", "redeemed", "expired", "revoked",
]);

/* ══════════════ Profiles & roles ══════════════ */

export const profiles = pgTable("profiles", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  role: userRoleEnum("role").notNull().default("driver"),
  fullName: text("full_name"),
  phone: text("phone"),
  /** Set once the user picks driver/owner during onboarding */
  onboardingCompleted: boolean("onboarding_completed").notNull().default(false),
  onboardingChoice: text("onboarding_choice"),
  /** Which experience the user is currently in — driver or owner */
  activeMode: text("active_mode").notNull().default("driver"),
  /** Admin-imposed suspension — sessions are rejected while true */
  suspended: boolean("suspended").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ══════════════ Parking listings ══════════════
   Availability is folded into the listing (openTime/closeTime/
   availableDays) matching the existing domain model — a separate
   availability table would duplicate the same data. */

export const parkingSpaces = pgTable(
  "parking_spaces",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    type: spaceTypeEnum("type").notNull(),
    vehicleTypes: jsonb("vehicle_types").$type<string[]>().notNull().default([]),
    pricePerHour: numeric("price_per_hour", { precision: 10, scale: 2 }).notNull(),
    pricePerDay: numeric("price_per_day", { precision: 10, scale: 2 }),
    address: text("address").notNull(),
    area: text("area").notNull(),
    city: text("city").notNull().default(""),
    distanceKm: numeric("distance_km", { precision: 6, scale: 2 }).notNull().default("0"),
    amenities: jsonb("amenities").$type<string[]>().notNull().default([]),
    rating: numeric("rating", { precision: 3, scale: 2 }).notNull().default("0"),
    reviewCount: integer("review_count").notNull().default(0),
    available: boolean("available").notNull().default(true),
    status: listingStatusEnum("status").notNull().default("live"),
    bayIndex: integer("bay_index"),
    photos: jsonb("photos").$type<string[]>().notNull().default([]),
    spotSize: spotSizeEnum("spot_size").notNull().default("standard"),
    openTime: text("open_time"), // "HH:MM" daily window; null = 24h
    closeTime: text("close_time"),
    availableDays: jsonb("available_days").$type<number[]>().notNull().default([]), // 0=Sun..6=Sat; empty = every day
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("parking_spaces_owner_idx").on(t.ownerId),
    index("parking_spaces_status_idx").on(t.status, t.available),
    index("parking_spaces_city_idx").on(t.city),
  ]
);

export const vehicles = pgTable(
  "vehicles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    type: vehicleTypeEnum("type").notNull(),
    label: text("label").notNull(), // e.g. "White Swift · DL01AB1234"
    plate: text("plate"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("vehicles_user_idx").on(t.userId)]
);

/* ══════════════ Bookings ══════════════ */

export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    spaceId: uuid("space_id").notNull().references(() => parkingSpaces.id),
    customerId: text("customer_id").notNull().references(() => user.id),
    ownerId: text("owner_id").notNull().references(() => user.id),
    startTime: timestamp("start_time", { withTimezone: true }).notNull(),
    endTime: timestamp("end_time", { withTimezone: true }).notNull(),
    status: bookingStatusEnum("status").notNull().default("pending"),
    // pricing snapshot — computed server-side, never trusted from client
    ownerCharge: numeric("owner_charge", { precision: 10, scale: 2 }).notNull(),
    markup: numeric("markup", { precision: 10, scale: 2 }).notNull(),
    loyaltyDiscount: numeric("loyalty_discount", { precision: 10, scale: 2 }).notNull().default("0"),
    customerTotal: numeric("customer_total", { precision: 10, scale: 2 }).notNull(),
    ownerPayout: numeric("owner_payout", { precision: 10, scale: 2 }).notNull(),
    platformRevenue: numeric("platform_revenue", { precision: 10, scale: 2 }).notNull(),
    cyclePosition: integer("cycle_position"),
    paymentId: uuid("payment_id"),
    /** Owner payout settlement lifecycle: accrued → processing → settled */
    settlementStatus: text("settlement_status").notNull().default("accrued"),
    settledAt: timestamp("settled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("bookings_customer_idx").on(t.customerId),
    index("bookings_owner_idx").on(t.ownerId),
    index("bookings_space_time_idx").on(t.spaceId, t.startTime, t.endTime),
    // overlap conflicts are enforced transactionally in the booking service
    // (a tstzrange exclusion constraint is added in the migration SQL)
  ]
);

export const bookingStatusHistory = pgTable(
  "booking_status_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id").notNull().references(() => bookings.id, { onDelete: "cascade" }),
    status: bookingStatusEnum("status").notNull(),
    note: text("note"),
    actorId: text("actor_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("booking_history_idx").on(t.bookingId)]
);

/* ══════════════ Payments (Razorpay) ══════════════ */

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id").notNull().references(() => bookings.id),
    razorpayOrderId: text("razorpay_order_id").notNull().unique(),
    razorpayPaymentId: text("razorpay_payment_id").unique(),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(), // INR
    currency: text("currency").notNull().default("INR"),
    status: paymentStatusEnum("status").notNull().default("created"),
    method: text("method"), // upi, card, netbanking… (never PAN/credentials)
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("payments_booking_idx").on(t.bookingId)]
);

/** Append-only ledger of platform commission per completed booking */
export const platformCommissions = pgTable(
  "platform_commissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id").notNull().references(() => bookings.id),
    ownerPayout: numeric("owner_payout", { precision: 10, scale: 2 }).notNull(),
    grossMarkup: numeric("gross_markup", { precision: 10, scale: 2 }).notNull(),
    discountFunded: numeric("discount_funded", { precision: 10, scale: 2 }).notNull().default("0"),
    netRevenue: numeric("net_revenue", { precision: 10, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("commissions_booking_uniq").on(t.bookingId)]
);

/* ══════════════ Loyalty & rewards ══════════════ */

export const loyaltyConfigs = pgTable("loyalty_configs", {
  id: integer("id").primaryKey().default(1),
  cycleLength: integer("cycle_length").notNull().default(10),
  discountSchedule: jsonb("discount_schedule")
    .$type<Record<string, number>>()
    .notNull()
    .default({ "4": 0.25, "5": 0.25, "9": 0.5, "10": 0.5 }),
  markupRate: numeric("markup_rate", { precision: 5, scale: 4 }).notNull().default("0.25"),
  enabled: boolean("enabled").notNull().default(true),
  vouchersEnabled: boolean("vouchers_enabled").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const loyaltyProfiles = pgTable("loyalty_profiles", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  completedBookings: integer("completed_bookings").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One row per counted completion — unique bookingId prevents double counting */
export const loyaltyDiscountHistory = pgTable(
  "loyalty_discount_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    bookingId: uuid("booking_id").notNull().references(() => bookings.id),
    cyclePosition: integer("cycle_position").notNull(),
    rate: numeric("rate", { precision: 5, scale: 4 }).notNull(),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("loyalty_hist_booking_uniq").on(t.bookingId),
    index("loyalty_hist_user_idx").on(t.userId),
  ]
);

export const milestoneConfigs = pgTable("milestone_configs", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(), // "25" | "50" | "75" | "100"
  cyclePosition: integer("cycle_position").notNull(),
  voucherBrand: text("voucher_brand").notNull(),
  voucherValue: numeric("voucher_value", { precision: 10, scale: 2 }),
  expiryDays: integer("expiry_days"),
  demo: boolean("demo").notNull().default(true),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** Issuance ledger — one voucher per user/milestone/cycle, enforced by PK */
export const milestoneIssuances = pgTable(
  "milestone_issuances",
  {
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    milestoneKey: text("milestone_key").notNull(),
    cycleNumber: integer("cycle_number").notNull(),
    voucherId: uuid("voucher_id"),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.milestoneKey, t.cycleNumber] })]
);

export const giftVouchers = pgTable(
  "gift_vouchers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    milestoneKey: text("milestone_key").notNull(),
    brand: text("brand").notNull(),
    value: numeric("value", { precision: 10, scale: 2 }),
    code: text("code"), // real partner code when integrations exist; null for demo
    status: voucherStatusEnum("status").notNull().default("active"),
    demo: boolean("demo").notNull().default(true),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    redeemedAt: timestamp("redeemed_at", { withTimezone: true }),
  },
  (t) => [index("vouchers_user_idx").on(t.userId)]
);

/* ══════════════ Reviews, notifications ══════════════ */

export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    spaceId: uuid("space_id").notNull().references(() => parkingSpaces.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id),
    authorName: text("author_name").notNull(),
    rating: integer("rating").notNull(), // 1–5
    text: text("text").notNull(),
    /** Admin moderation — hidden reviews stay in DB but are excluded from public views */
    hidden: boolean("hidden").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("reviews_space_idx").on(t.spaceId)]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // booking_confirmation | payment_success | voucher_issued …
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    read: boolean("read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.read)]
);

/** Append-only log of every transactional email attempt — audit + dedupe */
export const emailLogs = pgTable(
  "email_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    toEmail: text("to_email").notNull(),
    template: text("template").notNull(), // otp | welcome | booking_confirmation | …
    subject: text("subject").notNull(),
    status: text("status").notNull(), // sent | dev_logged | failed | skipped | delivered | bounced | complained
    error: text("error"),
    /** Resend message id — used to correlate delivery webhook events */
    resendId: text("resend_id"),
    /** Related booking for delivery tracing (null for auth emails) */
    bookingId: uuid("booking_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("email_logs_user_idx").on(t.userId), index("email_logs_created_idx").on(t.createdAt), index("email_logs_resend_idx").on(t.resendId)]
);

/* ══════════════ Owner settlements (payout tracking) ══════════════
   Razorpay collects the customer payment; owner bank payouts are a
   separate manual/ops process tracked here — never implied as automatic. */

export const settlementStatusEnum = pgEnum("settlement_status", [
  "pending", "eligible", "processing", "settled", "failed", "on_hold",
]);

export const settlements = pgTable(
  "settlements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id").notNull().references(() => bookings.id),
    ownerId: text("owner_id").notNull().references(() => user.id),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(), // owner allocation (80% of collected)
    status: settlementStatusEnum("status").notNull().default("eligible"),
    reference: text("reference"), // bank/UTR reference once settled
    settledAt: timestamp("settled_at", { withTimezone: true }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("settlements_booking_uniq").on(t.bookingId), // one settlement per booking — no duplicates
    index("settlements_owner_idx").on(t.ownerId, t.status),
  ]
);

/** Append-only history of every settlement status transition */
export const settlementEvents = pgTable(
  "settlement_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    settlementId: uuid("settlement_id").notNull().references(() => settlements.id, { onDelete: "cascade" }),
    fromStatus: text("from_status").notNull(),
    toStatus: text("to_status").notNull(),
    actorId: text("actor_id"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("settlement_events_idx").on(t.settlementId)]
);
