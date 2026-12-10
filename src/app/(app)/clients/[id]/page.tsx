import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";
import { Card, LinkButton, StatusPill } from "@/components/ui";
import { ClientForm, DeleteClientButton } from "@/components/catalog-forms";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/format";
import type { Client, InvoiceStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Client" };

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireBusiness();
  const supabase = await createClient();
  const [{ data: client }, { data: invoices }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle<Client>(),
    supabase
      .from("invoices")
      .select("id, number, status, total_kobo, amount_paid_kobo, issue_date")
      .eq("client_id", id)
      .order("created_at", { ascending: false })
      .returns<{ id: string; number: string | null; status: InvoiceStatus; total_kobo: number; amount_paid_kobo: number; issue_date: string }[]>(),
  ]);
  if (!client) notFound();

  const real = (invoices ?? []).filter((i) => i.status !== "draft" && i.status !== "void");
  const billed = real.reduce((a, i) => a + Number(i.total_kobo), 0);
  const paid = real.reduce((a, i) => a + Number(i.amount_paid_kobo), 0);

  return (
    <div>
      <Link href="/clients" className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Clients
      </Link>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-bold md:text-[32px]">{client.name}</h1>
        <LinkButton href={`/invoices/new?client=${client.id}`}>
          <Plus className="size-5" aria-hidden /> New invoice
        </LinkButton>
      </div>

      <div className="mb-6 grid grid-cols-3 gap-3">
        {[
          ["Billed", billed],
          ["Paid", paid],
          ["Owed", billed - paid],
        ].map(([label, v]) => (
          <Card key={label as string} className="p-4">
            <p className="text-sm text-muted">{label}</p>
            <p className="tabular mt-1 text-lg font-bold sm:text-2xl">{formatMoney(v as number)}</p>
          </Card>
        ))}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_1fr]">
        <section>
          <h2 className="mb-3 text-lg font-semibold">Invoices</h2>
          {(invoices ?? []).length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-6 text-center text-muted">No invoices for {client.name} yet.</p>
          ) : (
            <Card className="divide-y divide-border">
              {(invoices ?? []).map((i) => (
                <Link key={i.id} href={i.status === "draft" ? `/invoices/${i.id}/edit` : `/invoices/${i.id}`} className="flex items-center gap-3 p-4 hover:bg-surface-2/60">
                  <div className="flex-1">
                    <p className="font-mono text-sm font-semibold">{i.number ?? "Draft"}</p>
                    <p className="text-xs text-muted">{formatDate(i.issue_date)}</p>
                  </div>
                  <StatusPill status={i.status} />
                  <p className="tabular w-28 text-right font-semibold">{formatMoney(Number(i.total_kobo))}</p>
                </Link>
              ))}
            </Card>
          )}
        </section>
        <section>
          <h2 className="mb-3 text-lg font-semibold">Details</h2>
          <Card className="p-5">
            <ClientForm client={client} />
          </Card>
          <div className="mt-4">
            <DeleteClientButton id={client.id} />
          </div>
        </section>
      </div>
    </div>
  );
}
