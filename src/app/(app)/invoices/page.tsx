import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Search } from "lucide-react";
import { Card, EmptyState, LinkButton, PageHeader, StatusPill, cx } from "@/components/ui";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/money";
import { dueLabel, formatDate } from "@/lib/format";
import type { InvoiceStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Invoices" };

const FILTERS = {
  all: { label: "All", statuses: null },
  unpaid: { label: "Unpaid", statuses: ["sent", "viewed", "partial", "overdue"] },
  overdue: { label: "Overdue", statuses: ["overdue"] },
  paid: { label: "Paid", statuses: ["paid"] },
  draft: { label: "Drafts", statuses: ["draft"] },
} as const;
type FilterKey = keyof typeof FILTERS;

type Row = {
  id: string;
  number: string | null;
  status: InvoiceStatus;
  total_kobo: number;
  amount_paid_kobo: number;
  issue_date: string;
  due_date: string;
  created_at: string;
  clients: { name: string } | null;
};

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requireBusiness();
  const sp = await searchParams;
  const filter: FilterKey = sp.status && sp.status in FILTERS ? (sp.status as FilterKey) : "all";
  const q = (sp.q ?? "").trim().toLowerCase().slice(0, 80);

  const supabase = await createClient();
  let query = supabase
    .from("invoices")
    .select("id, number, status, total_kobo, amount_paid_kobo, issue_date, due_date, created_at, clients(name)")
    .order("created_at", { ascending: false })
    .limit(300);
  const statuses = FILTERS[filter].statuses;
  if (statuses) query = query.in("status", statuses as unknown as string[]);
  const { data } = await query.returns<Row[]>();

  const rows = (data ?? []).filter(
    (r) => !q || (r.number ?? "").toLowerCase().includes(q) || (r.clients?.name ?? "").toLowerCase().includes(q),
  );

  const href = (key: FilterKey) => {
    const p = new URLSearchParams();
    if (key !== "all") p.set("status", key);
    if (q) p.set("q", q);
    const s = p.toString();
    return s ? `/invoices?${s}` : "/invoices";
  };

  return (
    <div>
      <PageHeader title="Invoices" action={<LinkButton href="/invoices/new" className="hidden lg:inline-flex">New invoice</LinkButton>} />

      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <nav aria-label="Filter invoices" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
          {(Object.keys(FILTERS) as FilterKey[]).map((key) => (
            <Link
              key={key}
              href={href(key)}
              aria-current={filter === key ? "page" : undefined}
              className={cx(
                "inline-flex min-h-10 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors",
                filter === key ? "border-primary bg-primary text-on-primary" : "border-border bg-surface text-muted hover:text-ink",
              )}
            >
              {FILTERS[key].label}
            </Link>
          ))}
        </nav>
        <form action="/invoices" className="relative md:w-72" role="search">
          {filter !== "all" && <input type="hidden" name="status" value={filter} />}
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" aria-hidden />
          <label htmlFor="q" className="sr-only">
            Search invoices
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Search client or number"
            className="min-h-11 w-full rounded-md border border-border bg-surface pr-3 pl-10 text-base placeholder:text-subtle focus:border-primary focus:ring-4 focus:ring-primary/15 focus:outline-none"
          />
        </form>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<FileText className="size-6" aria-hidden />}
          title={q ? "No matches" : filter === "all" ? "No invoices yet" : `No ${FILTERS[filter].label.toLowerCase()} invoices`}
          body={q ? `Nothing matches “${q}”. Try a client name or an invoice number.` : "Create an invoice and it will show up here."}
          action={!q && <LinkButton href="/invoices/new">Create invoice</LinkButton>}
        />
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-left">
            <thead className="hidden border-b border-border bg-surface-2/60 text-xs font-semibold tracking-wide text-subtle uppercase md:table-header-group">
              <tr>
                <th className="px-5 py-3 font-semibold">Client</th>
                <th className="px-5 py-3 font-semibold">Number</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Due</th>
                <th className="px-5 py-3 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => {
                const link = r.status === "draft" ? `/invoices/${r.id}/edit` : `/invoices/${r.id}`;
                const due = Number(r.total_kobo) - Number(r.amount_paid_kobo);
                return (
                  <tr key={r.id} className="group relative block hover:bg-surface-2/60 md:table-row">
                    <td className="block px-4 pt-4 md:table-cell md:px-5 md:py-4">
                      <Link href={link} className="font-semibold after:absolute after:inset-0 focus-visible:outline-none">
                        {r.clients?.name ?? <span className="text-subtle">No client</span>}
                      </Link>
                      <span className="ml-2 md:hidden">
                        <StatusPill status={r.status} />
                      </span>
                    </td>
                    <td className="block px-4 font-mono text-sm text-muted md:table-cell md:px-5">{r.number ?? "—"}</td>
                    <td className="hidden px-5 md:table-cell">
                      <StatusPill status={r.status} />
                    </td>
                    <td className="block px-4 pb-4 text-sm text-muted md:table-cell md:px-5 md:pb-0">
                      <span className={r.status === "overdue" ? "font-medium text-danger" : ""}>
                        {r.status === "draft" ? `Created ${formatDate(r.created_at)}` : r.status === "paid" ? "Paid" : dueLabel(r.status, r.due_date)}
                      </span>
                    </td>
                    <td className="tabular absolute top-4 right-4 text-right font-semibold md:static md:px-5">
                      {formatMoney(Number(r.total_kobo))}
                      {r.status === "partial" && <span className="block text-xs font-normal text-warning">{formatMoney(due)} left</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
