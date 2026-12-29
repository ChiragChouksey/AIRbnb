import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { emailOTP } from "better-auth/plugins";
import { getDb, dbEnabled } from "@/db";
import { emails } from "@/lib/email";
import * as schema from "@/db/schema";
import { profiles } from "@/db/schema";

/**
 * Better Auth — email+password with email-OTP verification.
 * Lazy: only constructed when DATABASE_URL is configured.
 *
 * Env:
 *   BETTER_AUTH_SECRET — session signing secret (required in prod)
 *   BETTER_AUTH_URL    — public base URL (defaults to request origin)
 *   RESEND_API_KEY / EMAIL_FROM — OTP delivery
 */

function buildAuth() {
  return betterAuth({
      appName: "SpareBay",
      secret: process.env.BETTER_AUTH_SECRET,
      baseURL: process.env.BETTER_AUTH_URL,
      database: drizzleAdapter(getDb(), {
        provider: "pg",
        schema: {
          user: schema.user,
          session: schema.session,
          account: schema.account,
          verification: schema.verification,
        },
      }),
      emailAndPassword: {
        enabled: true,
        requireEmailVerification: true,
      },
      // Role lives in `profiles.role` (driver|owner|admin) — set server-side
      // only, never from sign-up input.
      databaseHooks: {
        user: {
          create: {
            after: async (u) => {
              // Every signup gets a profile row; role defaults to driver.
              const db = getDb();
              await db
                .insert(profiles)
                .values({ userId: u.id, role: "driver", fullName: u.name })
                .onConflictDoNothing();
              void emails.welcome(u.email, u.name, u.id);
            },
          },
        },
      },
      plugins: [
        emailOTP({
          otpLength: 6,
          expiresIn: 300, // 5 minutes
          allowedAttempts: 3,
          storeOTP: "hashed",
          sendVerificationOnSignUp: true,
          sendVerificationOTP: async ({ email, otp }) => {
            await emails.otp(email, otp);
          },
        }),
      ],
      rateLimit: {
        enabled: true,
        window: 60,
        max: 30,
      },
    });
}

let _auth: ReturnType<typeof buildAuth> | null = null;

export function getAuth() {
  if (!dbEnabled) {
    throw new Error("Auth requires DATABASE_URL — database is not configured.");
  }
  _auth ??= buildAuth();
  return _auth;
}

export const authEnabled = dbEnabled;
