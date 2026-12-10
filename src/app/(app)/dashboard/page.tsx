import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, CircleDot, Eye, FileText, Send, Wallet } from "lucide-react";
import { Card, EmptyState, LinkButton, StatusPill, cx } from "@/components/ui";
import { RemindButton } from "@/components/invoice/invoice-actions";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { formatMoney, formatMoneyShort } from "@/lib/money";
import { dueLabel, timeAgo, todayISO } from "@/lib/format";
import type { InvoiceStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Dashboard" };

type Row = {
  id: string;
  number: string | null;
  status: InvoiceStatus;
  total_kobo: number;
  amount_paid_kobo: number;
  due_date: string;
  viewed_at: string | null;
  clients: { name: string } | null;
};

type EventRow = {
  id: number;
  type: string;
  created_at: string;
  meta: { amount_kobo?: number };
  invoices: { id: string; number: string | null; clients: { name: string } | null } | null;
};

export default async function DashboardPage() {
  const business = await requireBusiness();
  const supabase = await createClient();
  const monthStart = todayISO().slice(0, 8) + "01";

  const [{ data: open }, { data: payments }, { data: events }, { count: sentCount }] = await Promise.all([
    supabase
      .from("invoices")
      .select("id, number, status, total_kobo, amount_paid_kobo, due_date, viewed_at, clients(name)")
      .in("status", ["sent", "viewed", "partial", "overdue"])
      .order("due_date")
      .returns<Row[]>(),
    supabase.from("payments").select("amount_kobo").gte("paid_at", monthStart),
    supabase
      .from("invoice_events")
      .select("id, type, created_at, meta, invoices(id, number, clients(name))")
      .order("created_at", { ascending: false })
      .limit(8)
      .returns<EventRow[]>(),
    supabase.from("invoices").select("id", { count: "exact", head: true }).neq("status", "draft"),
  ]);

  const rows = open ?? [];
  const balance = (r: Row) => Number(r.total_kobo) - Number(r.amount_paid_kobo);
  const outstanding = rows.reduce((a, r) => a + balance(r), 0);
  const overdue = rows.filter((r) => r.status === "overdue");
  const overdueSum = overdue.reduce((a, r) => a + balance(r), 0);
  const paidThisMonth = (payments ?? []).reduce((a, p) => a + Number(p.amount_kobo), 0);
  const attention = [...overdue, ...rows.filter((r) => r.status === "viewed" || r.status === "partial")].slice(0, 6);

  const firstName = business.name.split(" ")[0];
  const isNew = (sentCount ?? 0) === 0;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-muted">{greeting()},</p>
          <h1 className="text-2xl font-bold md:text-[32px]">{firstName}</h1>
        </div>
        <LinkButton href="/invoices/new" className="hidden lg:inline-flex">
          New invoice
        </LinkButton>
      </div>

      {isNew ? (
        <Card className="p-6">
          <h2 className="text-lg font-semibold">Get set up in 3 minutes</h2>
          <p className="mt-1 text-muted">Finish these and you&apos;re ready to get paid.</p>
          <ol className="mt-5 flex flex-col gap-2">
            <Step done label="Create your business" href="/settings" />
            <Step done={Boolean(business.account_number)} label="Add your bank details" href="/settings#payments" />
            <Step done={Boolean(business.logo_url)} label="Upload your logo" href="/settings#branding" />
            <Step done={false} label="Send your first invoice" href="/invoices/new" primary />
          </ol>
        </Card>
      ) : null}

      <section aria-label="Summary" className="grid gap-4 sm:grid-cols-3">
        <Stat icon={Wallet} label="Outstanding" value={formatMoneyShort(outstanding)} sub={`${rows.length} unpaid invoice${rows.length === 1 ? "" : "s"}`} />
        <Stat
          icon={CircleDot}
          label="Overdue"
          value={formatMoneyShort(overdueSum)}
          sub={overdue.length ? `${overdue.length} invoice${overdue.length === 1 ? "" : "s"} past due` : "Nothing overdue"}
          tone={overdue.length ? "danger" : undefined}
        />
        <Stat icon={Check} label="Paid this month" value={formatMoneyShort(paidThisMonth)} sub="All payment methods" tone="success" />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="attention">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="attention" className="text-lg font-semibold">
              Needs attention
            </h2>
            <Link href="/invoices" className="flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
              All invoices <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          {attention.length === 0 ? (
            <EmptyState
              icon={<Check className="size-6" aria-hidden />}
              title="You're all caught up"
              body={isNew ? "Overdue and unpaid invoices will show up here." : "No overdue or opened-but-unpaid invoices right now."}
            />
          ) : (
            <Card className="divide-y divide-border">
              {attention.map((r) => (
                <div key={r.id} className="flex items-center gap-3 p-4">
                  <Link href={`/invoices/${r.id}`} className="min-w-0 flex-1 rounded-sm">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-semibold">{r.clients?.name ?? "No client"}</p>
                      <StatusPill status={r.status} />
                    </div>
                    <p className="tabular mt-0.5 text-sm text-muted">
                      <span className="font-mono">{r.number}</span> · {formatMoney(balance(r))} ·{" "}
                      <span className={r.status === "overdue" ? "font-medium text-danger" : ""}>{dueLabel(r.status, r.due_date)}</span>
                    </p>
                  </Link>
                  <RemindButton invoiceId={r.id} />
                </div>
              ))}
            </Card>
          )}
        </section>

        <section aria-labelledby="activity">
          <h2 id="activity" className="mb-3 text-lg font-semibold">
            Recent activity
          </h2>
          {(events ?? []).length === 0 ? (
            <EmptyState icon={<FileText className="size-6" aria-hidden />} title="No activity yet" body="When you send invoices, you'll see opens and payments here." />
          ) : (
            <Card className="p-2">
              <ul>
                {(events ?? []).map((e) => (
                  <li key={e.id}>
                    <Link href={e.invoices ? `/invoices/${e.invoices.id}` : "/invoices"} className="flex items-start gap-3 rounded-md p-2.5 hover:bg-surface-2">
                      <EventIcon type={e.type} />
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="truncate">
                          <span className="font-semibold">{e.invoices?.clients?.name ?? e.invoices?.number}</span> {eventText(e)}
                        </p>
                        <p className="text-xs text-subtle">
                          <span className="font-mono">{e.invoices?.number}</span> · {timeAgo(e.created_at)}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}

function greeting() {
  const h = Number(new Date().toLocaleString("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Lagos" }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Stat({ icon: Icon, label, value, sub, tone }: { icon: typeof Wallet; label: string; value: string; sub: string; tone?: "danger" | "success" }) {
  return (
    <Card className="p-5">
      <p className="flex items-center gap-2 text-sm font-medium text-muted">
        <Icon className={cx("size-4", tone === "danger" ? "text-danger" : tone === "success" ? "text-success" : "text-primary")} aria-hidden />
        {label}
      </p>
      <p className={cx("tabular mt-2 text-[28px] leading-none font-extrabold tracking-tight", tone === "danger" && value !== "₦0" && "text-danger")}>{value}</p>
      <p className="mt-2 text-sm text-subtle">{sub}</p>
    </Card>
  );
}

function Step({ done, label, href, primary }: { done: boolean; label: string; href: string; primary?: boolean }) {
  return (
    <li>
      <Link href={href} className="flex min-h-12 items-center gap-3 rounded-md px-2 hover:bg-surface-2">
        <span className={cx("grid size-6 shrink-0 place-items-center rounded-full border-2", done ? "border-success bg-success text-white" : "border-border")}>
          {done && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
        </span>
        <span className={cx("flex-1", done && "text-subtle line-through")}>{label}</span>
        {!done && primary && <ArrowRight className="size-4 text-primary" aria-hidden />}
        <span className="sr-only">{done ? "(done)" : "(to do)"}</span>
      </Link>
    </li>
  );
}

function EventIcon({ type }: { type: string }) {
  const map: Record<string, { icon: typeof Send; cls: string }> = {
    sent: { icon: Send, cls: "bg-info-soft text-info" },
    viewed: { icon: Eye, cls: "bg-primary-soft text-primary" },
    paid: { icon: Check, cls: "bg-success-soft text-success" },
    partial: { icon: Wallet, cls: "bg-warning-soft text-warning" },
    overdue: { icon: CircleDot, cls: "bg-danger-soft text-danger" },
  };
  const { icon: Icon, cls } = map[type] ?? { icon: FileText, cls: "bg-surface-2 text-muted" };
  return (
    <span className={cx("grid size-8 shrink-0 place-items-center rounded-full", cls)}>
      <Icon className="size-4" aria-hidden />
    </span>
  );
}

function eventText(e: EventRow) {
  const amount = e.meta?.amount_kobo ? ` ${formatMoney(Number(e.meta.amount_kobo))}` : "";
  switch (e.type) {
    case "sent":
      return "was sent an invoice";
    case "viewed":
      return "opened the invoice";
    case "paid":
      return `paid${amount} in full`;
    case "partial":
      return `paid${amount}`;
    case "reminded":
      return "was sent a reminder";
    case "overdue":
      return "is now overdue";
    case "voided":
      return "invoice was voided";
    default:
      return e.type;
  }
}
