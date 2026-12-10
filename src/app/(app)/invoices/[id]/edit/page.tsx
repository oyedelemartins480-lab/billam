import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { InvoiceBuilder } from "@/components/invoice/builder";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import type { Client, Invoice, InvoiceItem, Item } from "@/lib/types";

export const metadata: Metadata = { title: "Edit draft" };

export default async function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const business = await requireBusiness();
  const supabase = await createClient();

  const { data: inv } = await supabase.from("invoices").select("*").eq("id", id).maybeSingle<Invoice>();
  if (!inv) notFound();
  if (inv.status !== "draft") redirect(`/invoices/${id}`);

  const [lines, c, i] = await Promise.all([
    supabase.from("invoice_items").select("*").eq("invoice_id", id).order("position"),
    supabase.from("clients").select("*").order("name"),
    supabase.from("items").select("*").order("name"),
  ]);

  return (
    <Suspense>
      <InvoiceBuilder
        business={business}
        clients={(c.data ?? []) as Client[]}
        items={(i.data ?? []) as Item[]}
        initial={{
          id: inv.id,
          clientId: inv.client_id,
          issueDate: inv.issue_date,
          dueDate: inv.due_date,
          template: inv.template,
          vatMode: inv.vat_mode,
          discountKobo: Number(inv.discount_kobo),
          shippingKobo: Number(inv.shipping_kobo),
          notes: inv.notes ?? "",
          lines: ((lines.data ?? []) as InvoiceItem[]).map((l) => ({
            description: l.description,
            quantity: Number(l.quantity),
            unitPriceKobo: Number(l.unit_price_kobo),
            vatRate: Number(l.vat_rate),
          })),
        }}
      />
    </Suspense>
  );
}
