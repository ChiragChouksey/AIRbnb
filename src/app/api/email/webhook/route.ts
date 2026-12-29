import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { Resend } from "resend";
import { dbEnabled, getDb } from "@/db";
import { emailLogs } from "@/db/schema";

/**
 * Resend delivery webhook — updates email_logs status from real
 * delivery events (delivered / bounced / complained / failed).
 * Configure in Resend → Webhooks → https://<domain>/api/email/webhook
 * with events: email.delivered, email.bounced, email.complained, email.failed.
 * Requires RESEND_WEBHOOK_SECRET (the whsec_… signing secret).
 */
export async function POST(request: Request) {
  if (!dbEnabled || !process.env.RESEND_API_KEY) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook secret not configured" }, { status: 503 });

  const raw = await request.text();
  const resend = new Resend(process.env.RESEND_API_KEY);

  let event: { type?: string; data?: { email_id?: string } };
  try {
    event = resend.webhooks.verify({
      payload: raw,
      headers: {
        id: request.headers.get("svix-id") ?? "",
        timestamp: request.headers.get("svix-timestamp") ?? "",
        signature: request.headers.get("svix-signature") ?? "",
      },
      webhookSecret: secret,
    }) as typeof event;
  } catch {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  const emailId = event.data?.email_id;
  const type = event.type ?? "";
  if (!emailId || !type.startsWith("email.")) return NextResponse.json({ ok: true });

  const statusMap: Record<string, string> = {
    "email.delivered": "delivered",
    "email.bounced": "bounced",
    "email.complained": "bounced",
    "email.failed": "failed",
    "email.delivery_delayed": "queued",
  };
  const status = statusMap[type];
  if (!status) return NextResponse.json({ ok: true });

  await getDb()
    .update(emailLogs)
    .set({ status, updatedAt: new Date() })
    .where(eq(emailLogs.resendId, emailId));

  return NextResponse.json({ ok: true });
}
