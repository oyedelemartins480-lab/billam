import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { createAnonClient } from "@/lib/supabase/server";
import { isPublicId } from "@/lib/public-invoice";
import { isSupabaseConfigured } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { Card, buttonClass } from "@/components/ui";
import { PrintButton } from "@/components/print-button";

export const metadata: Metadata = { title: "Payment receipt", robots: { index: false } };

type Receipt = {
  payment: { amount_kobo: number; method: string; provider_ref: string | null; paid_at: string; receipt_public_id: string };
  invoice: { public_id: string; number: string; currency: string; total_kobo: number; amount_paid_kobo: number; status: string };
  business: { name: string; email: string | null; phone: string | null; address: string | null; logo_url: string | null; brand_color: string };
  client: { name: string; email: string | null } | null;
};

const METHOD: Record<string, string> = { paystack: "Online (Paystack)", transfer: "Bank transfer", cash: "Cash", pos: "POS", other: "Other" };

export default async function ReceiptPage({ params }: { params: Promise<{ receiptId: string }> }) {
  const { receiptId } = await params;
  if (!isPublicId(receiptId) || !isSupabaseConfigured()) notFound();
  const { data } = await createAnonClient().rpc("get_public_receipt", { p_receipt_id: receiptId });
  if (!data) notFound();
  const r = data as Receipt;
  const money = (k: number) => formatMoney(Number(k), r.invoice.currency);
  const balance = Math.max(0, Number(r.invoice.total_kobo) - Number(r.invoice.amount_paid_kobo));

  return (
    <main className="min-h-dvh bg-surface-2/60 px-4 py-10">
      <Card className="mx-auto max-w-md overflow-hidden">
        <div className="h-1.5" style={{ background: r.business.brand_color }} />
        <div className="p-6 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <CheckCircle2 className="animate-pop size-14 text-success" aria-hidden />
            <p className="mt-3 text-sm text-muted">Payment received by {r.business.name}</p>
            <p className="tabular mt-1 text-4xl font-extrabold tracking-tight">{money(r.payment.amount_kobo)}</p>
          </div>
          <dl className="mt-8 space-y-3 border-t border-border pt-6 text-sm">
            <Row label="Paid on" value={formatDate(r.payment.paid_at)} />
            <Row label="Method" value={METHOD[r.payment.method] ?? r.payment.method} />
            {r.payment.provider_ref && <Row label="Reference" value={<span className="font-mono text-xs">{r.payment.provider_ref}</span>} />}
            <Row label="Invoice" value={<span className="font-mono">{r.invoice.number}</span>} />
            {r.client && <Row label="Paid by" value={r.client.name} />}
            <Row label="Balance left" value={balance === 0 ? "Nothing, paid in full" : money(balance)} />
          </dl>
          <p className="mt-6 font-mono text-xs text-subtle">Receipt {r.payment.receipt_public_id}</p>
          <div className="no-print mt-6 flex gap-2">
            <Link href={`/i/${r.invoice.public_id}`} className={buttonClass("secondary", "md", "flex-1")}>
              View invoice
            </Link>
            <PrintButton />
          </div>
        </div>
      </Card>
    </main>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}
