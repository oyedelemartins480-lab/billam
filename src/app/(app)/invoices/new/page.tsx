import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { InvoiceBuilder } from "@/components/invoice/builder";
import { getBusiness, getUser } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import type { Client, Item } from "@/lib/types";
import { addDaysISO, todayISO } from "@/lib/format";

export const metadata: Metadata = { title: "New invoice" };

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const user = await getUser();
  const business = user ? await getBusiness() : null;
  if (user && !business) redirect("/onboarding?next=" + encodeURIComponent("/invoices/new?restore=1"));

  let clients: Client[] = [];
  let items: Item[] = [];
  if (business) {
    const supabase = await createClient();
    const [c, i] = await Promise.all([
      supabase.from("clients").select("*").order("name"),
      supabase.from("items").select("*").order("name"),
    ]);
    clients = (c.data ?? []) as Client[];
    items = (i.data ?? []) as Item[];
  }

  const { client } = await searchParams;
  const preselected = clients.find((c) => c.id === client);
  const today = todayISO();

  return (
    <div className={business ? "" : "mx-auto max-w-6xl px-4 py-6 md:px-6 md:py-10"}>
      <Suspense>
        <InvoiceBuilder
          business={business}
          clients={clients}
          items={items}
          initial={
            preselected && business
              ? {
                  clientId: preselected.id,
                  issueDate: today,
                  dueDate: addDaysISO(today, business.default_due_days),
                  template: business.default_template,
                  vatMode: business.vat_mode,
                  discountKobo: 0,
                  shippingKobo: 0,
                  notes: business.default_notes ?? "",
                  lines: [],
                }
              : undefined
          }
        />
      </Suspense>
    </div>
  );
}
