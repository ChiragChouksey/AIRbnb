import crypto from "crypto";
import Razorpay from "razorpay";

/**
 * Razorpay integration.
 *
 * Env:
 *   RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET — API credentials
 *   RAZORPAY_WEBHOOK_SECRET              — webhook signature secret
 *
 * Without credentials `paymentsEnabled` is false and the API returns a
 * clear 503 — checkout shows a labelled sandbox notice instead of faking
 * a successful payment.
 */

export const paymentsEnabled = Boolean(
  process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
);

let _rzp: Razorpay | null = null;
function client() {
  if (!_rzp) {
    _rzp = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });
  }
  return _rzp;
}

export interface CreateOrderInput {
  amountInr: number; // rupees, will be converted to paise
  receipt: string;   // e.g. booking uuid
  notes?: Record<string, string>;
}

export async function createRazorpayOrder(input: CreateOrderInput) {
  if (!paymentsEnabled) throw new Error("Razorpay is not configured");
  const order = await client().orders.create({
    amount: Math.round(input.amountInr * 100), // paise
    currency: "INR",
    receipt: input.receipt.slice(0, 40),
    notes: input.notes,
  });
  return { id: order.id as string, amount: order.amount as number, currency: order.currency as string };
}

/** Verify the checkout callback signature — never trust the client alone. */
export function verifyPaymentSignature(opts: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  if (!paymentsEnabled) return false;
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!)
    .update(`${opts.orderId}|${opts.paymentId}`)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(opts.signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Verify an incoming webhook's x-razorpay-signature header. */
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
