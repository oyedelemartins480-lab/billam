import "server-only";
import crypto from "node:crypto";
import { serverEnv } from "@/lib/env";

const API = "https://api.paystack.co";

export const isPaystackConfigured = () => Boolean(serverEnv().paystackSecretKey);

type InitResult = { authorization_url: string; access_code: string; reference: string };

export async function initializeTransaction(input: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
}): Promise<InitResult> {
  const res = await fetch(`${API}/transaction/initialize`, {
    method: "POST",
    headers: { Authorization: `Bearer ${serverEnv().paystackSecretKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: input.email,
      amount: input.amountKobo,
      currency: "NGN",
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata,
      channels: ["card", "bank_transfer", "ussd", "bank"],
    }),
    cache: "no-store",
  });
  const json = (await res.json()) as { status: boolean; message: string; data: InitResult };
  if (!res.ok || !json.status) throw new Error(json.message || "Paystack rejected the request");
  return json.data;
}

export type PaystackTransaction = {
  status: string;
  reference: string;
  amount: number;
  currency: string;
  paid_at: string | null;
  channel: string;
  metadata: { invoice_id?: string; public_id?: string } | null;
};

export async function verifyTransaction(reference: string): Promise<PaystackTransaction> {
  const res = await fetch(`${API}/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${serverEnv().paystackSecretKey}` },
    cache: "no-store",
  });
  const json = (await res.json()) as { status: boolean; message: string; data: PaystackTransaction };
  if (!res.ok || !json.status) throw new Error(json.message || "Could not verify transaction");
  return json.data;
}

/** Paystack signs webhook bodies with HMAC-SHA512 using the secret key. */
export function isValidSignature(rawBody: string, signature: string | null): boolean {
  if (!signature) return false;
  const expected = crypto.createHmac("sha512", serverEnv().paystackSecretKey).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signature, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
