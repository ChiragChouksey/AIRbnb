import { Resend } from "resend";
import { dbEnabled, getDb } from "@/db";
import { emailLogs } from "@/db/schema";

/**
 * Transactional email via Resend.
 *
 * Env:
 *   RESEND_API_KEY — resend.com API key
 *   EMAIL_FROM     — verified sender, e.g. "SpareBay <bookings@sparebay.in>"
 *
 * Without credentials, emails are logged to the server console and reported
 * as `dev: true` — nothing is silently faked as "sent".
 */

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const FROM = process.env.EMAIL_FROM ?? "SpareBay <onboarding@resend.dev>";

export interface SendResult {
  sent: boolean;
  dev: boolean;
  id?: string;
}

export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
  template?: string;
  userId?: string;
  bookingId?: string;
}): Promise<SendResult> {
  let result: SendResult;
  if (!resend) {
    console.log(`[email:dev] to=${opts.to} subject="${opts.subject}"`);
    console.log(opts.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300));
    result = { sent: false, dev: true };
  } else {
    const { data, error } = await resend.emails.send({
      from: FROM,
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
    });
    if (error) {
      console.error("[email] resend error:", error);
      result = { sent: false, dev: false };
    } else {
      result = { sent: true, dev: false, id: data?.id };
    }
  }
  // Audit log — never let logging break the caller's flow
  if (dbEnabled && opts.template) {
    try {
      await getDb().insert(emailLogs).values({
        userId: opts.userId ?? null,
        toEmail: opts.to,
        template: opts.template,
        subject: opts.subject,
        status: result.sent ? "sent" : result.dev ? "dev_logged" : "failed",
        resendId: result.id ?? null,
        bookingId: opts.bookingId ?? null,
      });
    } catch (e) {
      console.error("[email] log write failed:", e);
    }
  }
  return result;
}

/* ── Branded templates ─────────────────────────────────────────── */

const wrap = (title: string, body: string) => `
<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px;background:#0b1220;color:#e8ecf4;border-radius:16px">
  <div style="font-size:22px;font-weight:800">Spare<span style="color:#f59e0b">Bay</span></div>
  <h1 style="font-size:18px;margin:20px 0 8px">${title}</h1>
  <div style="font-size:14px;line-height:1.6;color:#aab4c8">${body}</div>
  <p style="margin-top:28px;font-size:11px;color:#5b6b85">SpareBay · parking, simplified. Demo environment until launch.</p>
</div>`;

export const emails = {
  otp: (email: string, otp: string, userId?: string) =>
    sendEmail({
      to: email,
      template: "otp",
      userId,
      subject: `${otp} is your SpareBay verification code`,
      html: wrap(
        "Verify your email",
        `<p>Your SpareBay verification code is:</p>
         <p style="font-size:32px;font-weight:800;letter-spacing:8px;color:#f59e0b">${otp}</p>
         <p>It expires in 5 minutes. If you didn't request this, ignore this email.</p>`
      ),
    }),

  welcome: (email: string, name: string, userId?: string) =>
    sendEmail({
      to: email,
      template: "welcome",
      userId,
      subject: "Welcome to SpareBay",
      html: wrap(
        `Welcome, ${name || "driver"}!`,
        `<p>Your account is ready. Book parking by the hour, earn loyalty discounts on every 4th–5th and 9th–10th trip, and unlock gift vouchers as you go.</p>`
      ),
    }),

  bookingConfirmation: (email: string, d: { ref: string; space: string; when: string; total: string } & { bookingId?: string }, userId?: string) =>
    sendEmail({
      to: email,
      template: "booking_confirmation",
      userId,
      bookingId: d.bookingId,
      subject: `Booking confirmed — ${d.ref}`,
      html: wrap(
        "Booking confirmed",
        `<p><strong>${d.space}</strong><br/>${d.when}<br/>Total paid: <strong>${d.total}</strong></p>
         <p>Show reference <code>${d.ref}</code> at the space. Demo booking — no real payment was processed.</p>`
      ),
    }),

  paymentSuccess: (email: string, d: { ref: string; amount: string } & { bookingId?: string }, userId?: string) =>
    sendEmail({
      to: email,
      template: "payment_success",
      userId,
      bookingId: d.bookingId,
      subject: `Payment received — ${d.ref}`,
      html: wrap(
        "Payment successful",
        `<p>We received <strong>${d.amount}</strong> for booking <code>${d.ref}</code>. Your reservation is confirmed.</p>`
      ),
    }),

  paymentFailed: (email: string, d: { ref: string } & { bookingId?: string }, userId?: string) =>
    sendEmail({
      to: email,
      template: "payment_failure",
      userId,
      bookingId: d.bookingId,
      subject: `Payment failed — ${d.ref}`,
      html: wrap(
        "Payment failed",
        `<p>Your payment for booking <code>${d.ref}</code> didn't go through. No amount was captured — you can retry from your bookings.</p>`
      ),
    }),

  bookingCancelled: (email: string, d: { ref: string; space: string } & { bookingId?: string }, userId?: string) =>
    sendEmail({
      to: email,
      template: "booking_cancellation",
      userId,
      bookingId: d.bookingId,
      subject: `Booking cancelled — ${d.ref}`,
      html: wrap(
        "Booking cancelled",
        `<p>Your booking at <strong>${d.space}</strong> (<code>${d.ref}</code>) has been cancelled.</p>`
      ),
    }),

  voucherIssued: (email: string, d: { brand: string; value: string } & { bookingId?: string }, userId?: string) =>
    sendEmail({
      to: email,
      template: "voucher_reward",
      userId,
      bookingId: d.bookingId,
      subject: `You earned a ${d.brand} voucher!`,
      html: wrap(
        "Milestone reward unlocked",
        `<p>Congratulations — you reached a loyalty milestone and earned a <strong>${d.brand}</strong> voucher${d.value ? ` worth ${d.value}` : ""}.</p>
         <p>Find it in your <a href="/rewards" style="color:#f59e0b">Rewards</a> page. Demo voucher until partner integrations go live.</p>`
      ),
    }),
};
