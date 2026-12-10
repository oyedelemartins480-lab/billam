import Link from "next/link";
import { CheckCircle2, Download, Landmark, Receipt } from "lucide-react";
import { CopyButton } from "@/components/copy-button";
import { InvoicePaper } from "@/components/invoice/invoice-paper";
import { PayPanel } from "@/components/invoice/pay-panel";
import { Card, StatusPill, buttonClass } from "@/components/ui";
import { dueLabel, formatDate } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import type { InvoiceView } from "@/lib/types";

/** What the customer sees: the invoice, how much is due, and every way to pay it. */
export function CustomerView({
  invoice,
  publicId,
  payments = [],
  paystackEnabled,
  demo,
  notice,
}: {
  invoice: InvoiceView;
  publicId: string;
  payments?: { amount_kobo: number; method: string; paid_at: string; receipt_public_id: string }[];
  paystackEnabled: boolean;
  demo?: boolean;
  notice?: React.ReactNode;
}) {
  const balance = Math.max(0, invoice.totalKobo - invoice.amountPaidKobo);
  const money = (k: number) => formatMoney(k, invoice.currency);
  const payable = !["paid", "void"].includes(invoice.status) && balance > 0;
  const overdue = invoice.status === "overdue";

  return (
    <div className="min-h-dvh bg-surface-2/60 pb-28 lg:pb-12">
      <div className="mx-auto max-w-6xl px-4 py-6 md:px-6 md:py-10">
        {demo && (
          <p className="mb-4 rounded-md bg-primary-soft px-4 py-3 text-sm text-primary">
            Sample invoice. This is exactly what your customer sees when they open your link.{" "}
            <Link href="/invoices/new" className="font-semibold underline underline-offset-2">
              Make your own
            </Link>
          </p>
        )}
        {notice}

        <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm text-muted">Invoice from</p>
                <h1 className="text-xl font-bold">{invoice.business.name}</h1>
              </div>
              <div className="flex items-center gap-2">
                <StatusPill status={invoice.status} />
                <a href={`/api/invoices/${publicId}/pdf`} target="_blank" rel="noopener" className={buttonClass("secondary", "sm")}>
                  <Download className="size-4" aria-hidden /> PDF
                </a>
              </div>
            </div>
            <InvoicePaper invoice={invoice} />
          </div>

          <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
            <Card className="p-5">
              {invoice.status === "paid" ? (
                <div className="flex flex-col items-center py-4 text-center">
                  <CheckCircle2 className="animate-pop size-14 text-success" aria-hidden />
                  <p className="mt-3 text-xl font-bold">Paid in full</p>
                  <p className="text-muted">{invoice.totalKobo ? money(invoice.totalKobo) : ""} · thank you</p>
                </div>
              ) : invoice.status === "void" ? (
                <p className="py-4 text-center text-muted">This invoice was cancelled by {invoice.business.name}. Nothing is due.</p>
              ) : (
                <>
                  <p className="text-sm text-muted">{invoice.amountPaidKobo > 0 ? "Balance due" : "Amount due"}</p>
                  <p className="tabular mt-0.5 text-3xl font-extrabold tracking-tight">{money(balance)}</p>
                  <p className={overdue ? "font-semibold text-danger" : "text-muted"}>
                    {dueLabel(invoice.status, invoice.dueDate)} · {formatDate(invoice.dueDate)}
                  </p>
                  {paystackEnabled && invoice.currency === "NGN" && payable && (
                    <div className="mt-5 border-t border-border pt-5" id="pay">
                      <PayPanel publicId={publicId} amountLabel={money(balance)} defaultEmail={invoice.client?.email} demo={demo} />
                    </div>
                  )}
                </>
              )}
            </Card>

            {payable && invoice.business.accountNumber && (
              <Card className="p-5">
                <p className="flex items-center gap-2 font-semibold">
                  <Landmark className="size-5 text-primary" aria-hidden /> {paystackEnabled ? "Or pay by bank transfer" : "Pay by bank transfer"}
                </p>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted">Bank</dt>
                    <dd className="font-medium">{invoice.business.bankName}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">Account</dt>
                    <dd className="flex items-center gap-2">
                      <span className="font-mono text-base font-semibold tracking-wide">{invoice.business.accountNumber}</span>
                      <CopyButton value={invoice.business.accountNumber} />
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted">Name</dt>
                    <dd className="text-right font-medium">{invoice.business.accountName}</dd>
                  </div>
                </dl>
                <p className="mt-3 text-xs text-subtle">
                  Use <span className="font-mono">{invoice.number}</span> as the narration. {invoice.business.name} will confirm your
                  transfer.
                </p>
              </Card>
            )}

            {payments.length > 0 && (
              <Card className="p-5">
                <p className="font-semibold">Payments</p>
                <ul className="mt-2 divide-y divide-border">
                  {payments.map((p) => (
                    <li key={p.receipt_public_id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <span>
                        <span className="tabular font-semibold">{money(Number(p.amount_kobo))}</span>
                        <span className="block text-xs text-muted">{formatDate(p.paid_at)}</span>
                      </span>
                      <Link href={`/r/${p.receipt_public_id}`} className={buttonClass("ghost", "sm")}>
                        <Receipt className="size-4" aria-hidden /> Receipt
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </aside>
        </div>
      </div>

      {payable && paystackEnabled && invoice.currency === "NGN" && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/95 p-3 backdrop-blur lg:hidden">
          <a href="#pay" className={buttonClass("primary", "lg", "w-full")}>
            Pay {money(balance)}
          </a>
        </div>
      )}
    </div>
  );
}
