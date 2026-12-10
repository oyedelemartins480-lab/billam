import { NextResponse } from "next/server";
import { isPaystackConfigured, isValidSignature } from "@/lib/paystack";
import { settlePaystackReference } from "@/lib/payments";

/**
 * Paystack webhook. The signature proves the call came from Paystack; the
 * transaction is then re-verified with Paystack's API before anything is
 * recorded, and recording is idempotent on the reference.
 */
export async function POST(request: Request) {
  if (!isPaystackConfigured()) return NextResponse.json({ ok: false }, { status: 503 });

  const raw = await request.text();
  if (!isValidSignature(raw, request.headers.get("x-paystack-signature"))) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let event: { event?: string; data?: { reference?: string } };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  if (event.event === "charge.success" && event.data?.reference) {
    try {
      await settlePaystackReference(event.data.reference);
    } catch (e) {
      console.error("webhook settle failed", e);
      // A 5xx makes Paystack retry later, which is what we want.
      return NextResponse.json({ ok: false }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}
