import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { verifyTransaction } from "@/lib/paystack";
import { sendReceiptEmail } from "@/lib/email";

/**
 * Verifies a Paystack transaction with Paystack itself (never trusting the
 * browser or webhook body alone), checks it against the invoice, and records
 * it. Safe to call more than once for the same reference.
 */
export async function settlePaystackReference(reference: string): Promise<"recorded" | "ignored"> {
  const tx = await verifyTransaction(reference);
  if (tx.status !== "success" || tx.currency !== "NGN") return "ignored";

  const invoiceId = tx.metadata?.invoice_id;
  if (!invoiceId) return "ignored";

  const admin = createAdminClient();
  const { data: invoice } = await admin
    .from("invoices")
    .select("id, status, total_kobo, amount_paid_kobo")
    .eq("id", invoiceId)
    .maybeSingle();
  if (!invoice || invoice.status === "void" || invoice.status === "draft") return "ignored";

  const { data: existing } = await admin.from("payments").select("id").eq("provider_ref", tx.reference).maybeSingle();
  if (existing) return "recorded";

  const { data: payment, error } = await admin.rpc("record_payment", {
    p_invoice_id: invoiceId,
    p_amount_kobo: tx.amount,
    p_method: "paystack",
    p_provider_ref: tx.reference,
    p_note: `Paystack · ${tx.channel}`,
    p_paid_at: tx.paid_at ?? new Date().toISOString(),
  });
  if (error) throw new Error(error.message);

  await sendReceiptEmail(invoiceId, (payment as { receipt_public_id: string }).receipt_public_id).catch((e) =>
    console.error("receipt email failed", e),
  );
  return "recorded";
}
