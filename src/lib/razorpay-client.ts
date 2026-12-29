"use client";

/** Razorpay Checkout.js loader + promise wrapper. */

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

let loading: Promise<void> | null = null;

export function loadRazorpay(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("ssr"));
  if (window.Razorpay) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://checkout.razorpay.com/v1/checkout.js";
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Failed to load Razorpay checkout"));
      document.body.appendChild(s);
    });
  }
  return loading;
}

export interface CheckoutResult {
  paid: boolean;
  orderId?: string;
  paymentId?: string;
  signature?: string;
}

export async function openRazorpayCheckout(opts: {
  keyId: string;
  orderId: string;
  amountPaise: number;
  currency?: string;
  name?: string;
  description?: string;
  email?: string;
}): Promise<CheckoutResult> {
  await loadRazorpay();
  return new Promise((resolve) => {
    const rzp = new window.Razorpay!({
      key: opts.keyId,
      order_id: opts.orderId,
      amount: opts.amountPaise,
      currency: opts.currency ?? "INR",
      name: opts.name ?? "SpareBay",
      description: opts.description ?? "Parking booking",
      prefill: { email: opts.email },
      theme: { color: "#f59e0b" },
      handler: (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) =>
        resolve({
          paid: true,
          orderId: response.razorpay_order_id,
          paymentId: response.razorpay_payment_id,
          signature: response.razorpay_signature,
        }),
      modal: {
        ondismiss: () => resolve({ paid: false }),
      },
    });
    rzp.open();
  });
}
