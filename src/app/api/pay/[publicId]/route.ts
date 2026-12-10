import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { getPublicInvoice } from "@/lib/public-invoice";
import { initializeTransaction, isPaystackConfigured } from "@/lib/paystack";
import { env } from "@/lib/env";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const Body = z.object({ email: z.email("Enter a valid email address") });

/** Starts a Paystack checkout for an invoice's outstanding balance. */
export async function POST(request: Request, { params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;

  if (!rateLimit(`pay:${clientIp(request.headers)}`, 10, 60_000)) {
    return NextResponse.json({ error: "Too many attempts. Please wait a minute and try again." }, { status: 429 });
  }
  if (!isPaystackConfigured()) {
    return NextResponse.json({ error: "Online payment isn't set up for this business yet. Please pay by transfer." }, { status: 503 });
  }

  const parsed = Body.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
  }

  const data = await getPublicInvoice(publicId);
  if (!data) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });

  const inv = data.invoice;
  // The amount always comes from the database, never from the browser.
  const balance = Math.max(0, Number(inv.total_kobo) - Number(inv.amount_paid_kobo));
  if (inv.status === "paid" || inv.status === "void" || balance <= 0) {
    return NextResponse.json({ error: "This invoice has nothing left to pay." }, { status: 409 });
  }
  if (inv.currency !== "NGN") {
    return NextResponse.json({ error: "Online payment is only available for naira invoices." }, { status: 400 });
  }

  try {
    const reference = `bil_${publicId}_${crypto.randomBytes(6).toString("hex")}`;
    const tx = await initializeTransaction({
      email: parsed.data.email,
      amountKobo: balance,
      reference,
      callbackUrl: `${env.appUrl}/i/${publicId}`,
      metadata: { invoice_id: inv.id, public_id: publicId, invoice_number: inv.number },
    });
    return NextResponse.json({ url: tx.authorization_url });
  } catch (e) {
    console.error("paystack init failed", e);
    return NextResponse.json({ error: "We couldn't reach the payment provider. Please try again." }, { status: 502 });
  }
}
