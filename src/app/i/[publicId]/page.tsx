import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { CustomerView } from "@/components/invoice/customer-view";
import { getPublicInvoice } from "@/lib/public-invoice";
import { createClient } from "@/lib/supabase/server";
import { isPaystackConfigured } from "@/lib/paystack";
import { settlePaystackReference } from "@/lib/payments";
import { formatMoney } from "@/lib/money";
import { publicPayloadToView } from "@/lib/types";
import { formatDate } from "@/lib/format";

type Props = { params: Promise<{ publicId: string }>; searchParams: Promise<{ reference?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { publicId } = await params;
  const data = await getPublicInvoice(publicId);
  if (!data) return { title: "Invoice not found" };
  const amount = formatMoney(Math.max(0, data.invoice.total_kobo - data.invoice.amount_paid_kobo), data.invoice.currency);
  const title = `Invoice ${data.invoice.number} · ${data.business.name}`;
  const description = data.invoice.status === "paid" ? "Paid in full. Thank you!" : `${amount} due ${formatDate(data.invoice.due_date)} · Pay online`;
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, type: "website" },
  };
}

export default async function PublicInvoicePage({ params, searchParams }: Props) {
  const { publicId } = await params;
  const { reference } = await searchParams;

  // Returning from Paystack checkout: confirm with Paystack directly, then show the result.
  let outcome: "recorded" | "ignored" | "pending" | null = null;
  if (reference && isPaystackConfigured()) {
    outcome = await settlePaystackReference(reference).catch(() => "pending" as const);
  }
  const notice =
    outcome === "recorded" ? (
      <Banner tone="success">Payment received. Your receipt is on its way to your email.</Banner>
    ) : outcome === "ignored" ? (
      <Banner tone="warning">We couldn&apos;t confirm that payment yet. If you were charged, it will show here within a few minutes.</Banner>
    ) : outcome === "pending" ? (
      <Banner tone="warning">We&apos;re still confirming your payment. Refresh this page in a minute.</Banner>
    ) : null;

  const data = await getPublicInvoice(publicId);
  if (!data) notFound();

  // Record the first customer view. The database ignores views by the business owner.
  const supabase = await createClient();
  await supabase.rpc("mark_invoice_viewed", { p_public_id: publicId });

  return (
    <CustomerView
      invoice={publicPayloadToView(data)}
      publicId={publicId}
      payments={data.payments}
      paystackEnabled={isPaystackConfigured()}
      notice={notice}
    />
  );
}

function Banner({ tone, children }: { tone: "success" | "warning"; children: React.ReactNode }) {
  const Icon = tone === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div
      role="status"
      className={
        "mb-5 flex items-start gap-2 rounded-md px-4 py-3 text-sm font-medium " +
        (tone === "success" ? "bg-success-soft text-success" : "bg-warning-soft text-warning")
      }
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      {children}
    </div>
  );
}
