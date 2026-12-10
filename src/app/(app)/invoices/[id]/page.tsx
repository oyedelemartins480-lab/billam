import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, BellRing, Check, CircleDot, Download, ExternalLink, Eye, Send, Wallet, Ban } from "lucide-react";
import { Card, StatusPill, buttonClass, cx } from "@/components/ui";
import { InvoicePaper } from "@/components/invoice/invoice-paper";
import { RemindButton } from "@/components/invoice/invoice-actions";
import { DuplicateButton, RecordPaymentForm, ShareBar, UndoPaymentButton, VoidButton } from "@/components/invoice/detail-actions";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/money";
import { dueLabel, formatDate, timeAgo } from "@/lib/format";
import { invoiceToView, type Client, type Invoice, type InvoiceEvent, type InvoiceItem, type Payment } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("invoices").select("number").eq("id", id).maybeSingle();
  return { title: data?.number ?? "Invoice" };
}

const METHOD: Record<string, string> = { paystack: "Paystack", transfer: "Transfer", cash: "Cash", pos: "POS", other: "Other" };

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const business = await requireBusiness();
  const supabase = await createClient();

  const { data: inv } = await supabase.from("invoices").select("*").eq("id", id).maybeSingle<Invoice>();
  if (!inv) notFound();
  if (inv.status === "draft") redirect(`/invoices/${id}/edit`);

  const [{ data: items }, { data: client }, { data: payments }, { data: events }] = await Promise.all([
    supabase.from("invoice_items").select("*").eq("invoice_id", id).order("position"),
    inv.client_id ? supabase.from("clients").select("*").eq("id", inv.client_id).maybeSingle<Client>() : Promise.resolve({ data: null }),
    supabase.from("payments").select("*").eq("invoice_id", id).order("paid_at", { ascending: false }),
    supabase.from("invoice_events").select("*").eq("invoice_id", id).order("created_at", { ascending: false }),
  ]);

  const view = invoiceToView(inv, (items ?? []) as InvoiceItem[], business, (client as Client | null) ?? null);
  const balance = Math.max(0, Number(inv.total_kobo) - Number(inv.amount_paid_kobo));
  const open = !["paid", "void"].includes(inv.status);

  return (
    <div>
      <Link href="/invoices" className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Invoices
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-bold md:text-[28px]">{inv.number}</h1>
            <StatusPill status={inv.status} />
          </div>
          <p className="mt-1 text-muted">
            {client?.name ?? "No client"} · {formatMoney(Number(inv.total_kobo), inv.currency)} ·{" "}
            <span className={inv.status === "overdue" ? "font-semibold text-danger" : ""}>{dueLabel(inv.status, inv.due_date)}</span>
          </p>
        </div>
        {open && (
          <ShareBar
            publicId={inv.public_id}
            number={inv.number ?? ""}
            clientName={client?.name ?? null}
            clientPhone={client?.phone ?? null}
            businessName={business.name}
            amountLabel={formatMoney(balance, inv.currency)}
          />
        )}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <InvoicePaper invoice={view} />
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={`/api/invoices/${inv.public_id}/pdf`} target="_blank" rel="noopener" className={buttonClass("ghost", "sm")}>
              <Download className="size-4" aria-hidden /> Download PDF
            </a>
            <Link href={`/i/${inv.public_id}`} target="_blank" className={buttonClass("ghost", "sm")}>
              <ExternalLink className="size-4" aria-hidden /> Customer view
            </Link>
            <DuplicateButton invoiceId={inv.id} />
            {inv.status !== "void" && Number(inv.amount_paid_kobo) === 0 && <VoidButton invoiceId={inv.id} isDraft={false} />}
          </div>
        </div>

        <aside className="flex flex-col gap-4">
          <Card className="p-5">
            <p className="text-sm text-muted">{inv.status === "paid" ? "Paid in full" : inv.status === "void" ? "Voided" : "Balance due"}</p>
            <p className={cx("tabular mt-0.5 text-3xl font-extrabold tracking-tight", inv.status === "paid" && "text-success")}>
              {formatMoney(inv.status === "paid" ? Number(inv.total_kobo) : balance, inv.currency)}
            </p>
            {Number(inv.amount_paid_kobo) > 0 && inv.status !== "paid" && (
              <p className="mt-1 text-sm text-muted">{formatMoney(Number(inv.amount_paid_kobo), inv.currency)} paid so far</p>
            )}
            {open && (
              <div className="mt-5 flex flex-col gap-3 border-t border-border pt-5">
                <RecordPaymentForm invoiceId={inv.id} balanceKobo={balance} />
                {client?.email && <RemindButton invoiceId={inv.id} size="md" label="Email a reminder" />}
              </div>
            )}
          </Card>

          {(payments ?? []).length > 0 && (
            <Card className="p-5">
              <h2 className="font-semibold">Payments</h2>
              <ul className="mt-2 divide-y divide-border">
                {((payments ?? []) as Payment[]).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <div>
                      <p className="tabular font-semibold">{formatMoney(Number(p.amount_kobo), inv.currency)}</p>
                      <p className="text-xs text-muted">
                        {METHOD[p.method]} · {formatDate(p.paid_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Link href={`/r/${p.receipt_public_id}`} target="_blank" className="min-h-9 rounded-md px-2 py-2 text-xs font-semibold text-primary hover:bg-primary-soft">
                        Receipt
                      </Link>
                      {p.method !== "paystack" && <UndoPaymentButton paymentId={p.id} invoiceId={inv.id} />}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card className="p-5">
            <h2 className="font-semibold">Timeline</h2>
            <ol className="mt-3 flex flex-col gap-4">
              {((events ?? []) as InvoiceEvent[]).map((e) => (
                <li key={e.id} className="flex gap-3">
                  <TimelineIcon type={e.type} />
                  <div className="text-sm">
                    <p className="font-medium">{eventLabel(e, inv.currency)}</p>
                    <p className="text-xs text-subtle">{timeAgo(e.created_at)}</p>
                  </div>
                </li>
              ))}
              <li className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-muted">
                  <Check className="size-3.5" aria-hidden />
                </span>
                <div className="text-sm">
                  <p className="font-medium">Created</p>
                  <p className="text-xs text-subtle">{formatDate(inv.created_at)}</p>
                </div>
              </li>
            </ol>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function TimelineIcon({ type }: { type: string }) {
  const map: Record<string, [typeof Send, string]> = {
    sent: [Send, "bg-info-soft text-info"],
    viewed: [Eye, "bg-primary-soft text-primary"],
    reminded: [BellRing, "bg-surface-2 text-muted"],
    partial: [Wallet, "bg-warning-soft text-warning"],
    paid: [Check, "bg-success-soft text-success"],
    overdue: [CircleDot, "bg-danger-soft text-danger"],
    voided: [Ban, "bg-surface-2 text-muted"],
  };
  const [Icon, cls] = map[type] ?? [Check, "bg-surface-2 text-muted"];
  return (
    <span className={cx("grid size-7 shrink-0 place-items-center rounded-full", cls)}>
      <Icon className="size-3.5" aria-hidden />
    </span>
  );
}

function eventLabel(e: InvoiceEvent, currency: string) {
  const amount = typeof e.meta?.amount_kobo === "number" || typeof e.meta?.amount_kobo === "string" ? formatMoney(Number(e.meta.amount_kobo), currency) : "";
  switch (e.type) {
    case "sent":
      return "Sent";
    case "viewed":
      return "Opened by customer";
    case "reminded":
      return e.meta?.auto ? "Automatic reminder emailed" : "Reminder emailed";
    case "partial":
      return `Part payment · ${amount}`;
    case "paid":
      return `Paid · ${amount}`;
    case "overdue":
      return "Became overdue";
    case "voided":
      return "Voided";
    default:
      return e.type;
  }
}
