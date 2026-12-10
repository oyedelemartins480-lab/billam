import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getBusiness } from "@/lib/data";
import { todayISO } from "@/lib/format";

/** CSV export of every invoice, for accountants and backups. Amounts in naira. */
export async function GET() {
  const business = await getBusiness();
  if (!business) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = await createClient();
  const { data } = await supabase
    .from("invoices")
    .select("number, status, issue_date, due_date, currency, subtotal_kobo, discount_kobo, vat_kobo, shipping_kobo, total_kobo, amount_paid_kobo, paid_at, clients(name, email, tin)")
    .order("created_at");

  const header = ["Number", "Status", "Client", "Client email", "Client TIN", "Issue date", "Due date", "Currency", "Subtotal", "Discount", "VAT", "Delivery", "Total", "Paid", "Balance", "Paid at"];
  const naira = (k: number) => (Number(k) / 100).toFixed(2);
  // Quote every cell and neutralise spreadsheet formulas.
  const cell = (v: unknown) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };

  const rows = (data ?? []).map((i) => {
    const c = i.clients as unknown as { name: string; email: string | null; tin: string | null } | null;
    return [
      i.number ?? "DRAFT",
      i.status,
      c?.name,
      c?.email,
      c?.tin,
      i.issue_date,
      i.due_date,
      i.currency,
      naira(i.subtotal_kobo),
      naira(i.discount_kobo),
      naira(i.vat_kobo),
      naira(i.shipping_kobo),
      naira(i.total_kobo),
      naira(i.amount_paid_kobo),
      naira(Number(i.total_kobo) - Number(i.amount_paid_kobo)),
      i.paid_at ?? "",
    ];
  });

  const csv = [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="billam-invoices-${todayISO()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
