import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { ClientForm } from "@/components/catalog-forms";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/money";
import type { Client } from "@/lib/types";

export const metadata: Metadata = { title: "Clients" };

export default async function ClientsPage() {
  await requireBusiness();
  const supabase = await createClient();
  const [{ data: clients }, { data: open }] = await Promise.all([
    supabase.from("clients").select("*").order("name"),
    supabase.from("invoices").select("client_id, total_kobo, amount_paid_kobo").in("status", ["sent", "viewed", "partial", "overdue"]),
  ]);

  const owed = new Map<string, number>();
  for (const i of open ?? []) {
    if (!i.client_id) continue;
    owed.set(i.client_id, (owed.get(i.client_id) ?? 0) + Number(i.total_kobo) - Number(i.amount_paid_kobo));
  }
  const list = (clients ?? []) as Client[];

  return (
    <div>
      <PageHeader title="Clients" subtitle={list.length ? `${list.length} saved` : undefined} />
      <Card className="mb-6 p-5">
        <ClientForm startOpen={list.length === 0} />
      </Card>
      {list.length === 0 ? (
        <EmptyState icon={<Users className="size-6" aria-hidden />} title="No clients yet" body="Clients you add here, or bill on an invoice, are saved for next time." />
      ) : (
        <Card className="divide-y divide-border">
          {list.map((c) => {
            const due = owed.get(c.id) ?? 0;
            return (
              <Link key={c.id} href={`/clients/${c.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-surface-2/60">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft font-semibold text-primary">
                  {c.name.slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{c.name}</p>
                  <p className="truncate text-sm text-muted">{c.email ?? c.phone ?? "No contact details"}</p>
                </div>
                {due > 0 && (
                  <div className="text-right">
                    <p className="tabular font-semibold">{formatMoney(due)}</p>
                    <p className="text-xs text-subtle">owed</p>
                  </div>
                )}
                <ChevronRight className="size-5 text-subtle" aria-hidden />
              </Link>
            );
          })}
        </Card>
      )}
    </div>
  );
}
