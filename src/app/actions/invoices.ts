"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireBusiness } from "@/lib/data";
import { computeTotals } from "@/lib/money";
import { DraftSchema, PaymentSchema, firstError, type DraftInput } from "@/lib/schemas";
import { sendInvoiceEmail } from "@/lib/email";
import type { Invoice, InvoiceItem } from "@/lib/types";

export type SaveResult = { ok: true; id: string; publicId: string; clientId: string | null } | { ok: false; error: string };

/** Creates or updates a draft. Totals are always recomputed here, never trusted from the browser. */
export async function saveDraft(input: DraftInput): Promise<SaveResult> {
  const business = await requireBusiness();
  const parsed = DraftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const d = parsed.data;
  if (d.dueDate < d.issueDate) return { ok: false, error: "The due date can't be before the issue date" };

  const lines = d.lines.filter((l) => l.description.length > 0 || l.unitPriceKobo > 0);
  if (lines.some((l) => l.description.length === 0)) return { ok: false, error: "Every line item needs a description" };

  const supabase = await createClient();

  let clientId = d.clientId ?? null;
  if (!clientId && d.newClient) {
    const { data: c, error } = await supabase
      .from("clients")
      .insert({ business_id: business.id, name: d.newClient.name, email: d.newClient.email ?? null, phone: d.newClient.phone ?? null })
      .select("id")
      .single();
    if (error || !c) return { ok: false, error: "We couldn't save the new client" };
    clientId = c.id;
  }

  const vatMode = d.vatMode;
  const totals = computeTotals({
    lines: lines.map((l) => ({ quantity: l.quantity, unitPriceKobo: l.unitPriceKobo, vatRate: l.vatRate })),
    discountKobo: d.discountKobo,
    shippingKobo: d.shippingKobo,
    vatMode,
  });

  const row = {
    business_id: business.id,
    client_id: clientId,
    issue_date: d.issueDate,
    due_date: d.dueDate,
    currency: d.currency,
    template: d.template,
    vat_mode: vatMode,
    subtotal_kobo: totals.subtotalKobo,
    discount_kobo: totals.discountKobo,
    vat_kobo: totals.vatKobo,
    shipping_kobo: totals.shippingKobo,
    total_kobo: totals.totalKobo,
    notes: d.notes ?? null,
  };

  let invoice: Pick<Invoice, "id" | "public_id" | "status"> | null = null;
  if (d.id) {
    const { data: existing } = await supabase.from("invoices").select("id, public_id, status").eq("id", d.id).maybeSingle();
    if (!existing) return { ok: false, error: "Invoice not found" };
    if (existing.status !== "draft") return { ok: false, error: "This invoice has been sent and can't be edited" };
    const { error } = await supabase.from("invoices").update(row).eq("id", d.id);
    if (error) return { ok: false, error: "We couldn't save the invoice" };
    await supabase.from("invoice_items").delete().eq("invoice_id", d.id);
    invoice = existing;
  } else {
    const { data, error } = await supabase.from("invoices").insert(row).select("id, public_id, status").single();
    if (error || !data) return { ok: false, error: "We couldn't save the invoice" };
    invoice = data;
  }

  if (lines.length) {
    const { error } = await supabase.from("invoice_items").insert(
      lines.map((l, i) => ({
        invoice_id: invoice!.id,
        position: i,
        description: l.description,
        quantity: l.quantity,
        unit_price_kobo: l.unitPriceKobo,
        vat_rate: vatMode === "off" ? 0 : l.vatRate,
        line_total_kobo: totals.lines[i]!.lineTotalKobo,
        vat_kobo: totals.lines[i]!.vatKobo,
      })),
    );
    if (error) return { ok: false, error: "We couldn't save the line items" };
  }

  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  return { ok: true, id: invoice.id, publicId: invoice.public_id, clientId };
}

export type SendResult = { ok: true; number: string; publicId: string; emailed: boolean; clientPhone: string | null; clientName: string | null } | { ok: false; error: string };

/** Freezes the draft, assigns its number, schedules reminders and (optionally) emails the client. */
export async function sendInvoice(invoiceId: string, emailClient: boolean): Promise<SendResult> {
  await requireBusiness();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("send_invoice", { p_invoice_id: invoiceId });
  if (error || !data) return { ok: false, error: error?.message ?? "We couldn't send the invoice" };
  const inv = data as Invoice;

  let emailed = false;
  if (emailClient) {
    try {
      emailed = await sendInvoiceEmail(supabase, invoiceId, "invoice");
    } catch (e) {
      console.error("invoice email failed", e);
    }
  }

  let clientPhone: string | null = null;
  let clientName: string | null = null;
  if (inv.client_id) {
    const { data: c } = await supabase.from("clients").select("name, phone").eq("id", inv.client_id).maybeSingle();
    clientPhone = c?.phone ?? null;
    clientName = c?.name ?? null;
  }

  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  revalidatePath(`/invoices/${invoiceId}`);
  return { ok: true, number: inv.number!, publicId: inv.public_id, emailed, clientPhone, clientName };
}

export type FormState = { ok?: boolean; error?: string; message?: string };

export async function recordPayment(_prev: FormState, form: FormData): Promise<FormState> {
  await requireBusiness();
  const { toKobo } = await import("@/lib/money");
  const parsed = PaymentSchema.safeParse({
    invoiceId: form.get("invoiceId"),
    amountKobo: toKobo(String(form.get("amount") ?? "")),
    method: form.get("method"),
    paidAt: form.get("paidAt"),
    note: String(form.get("note") ?? ""),
  });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const p = parsed.data;

  const supabase = await createClient();
  const { data: inv } = await supabase.from("invoices").select("total_kobo, amount_paid_kobo, status").eq("id", p.invoiceId).maybeSingle();
  if (!inv) return { error: "Invoice not found" };
  const balance = Number(inv.total_kobo) - Number(inv.amount_paid_kobo);
  if (p.amountKobo > balance) return { error: "That's more than the balance due" };

  const { error } = await supabase.rpc("record_payment", {
    p_invoice_id: p.invoiceId,
    p_amount_kobo: p.amountKobo,
    p_method: p.method,
    p_note: p.note ?? null,
    p_paid_at: new Date(p.paidAt + "T12:00:00+01:00").toISOString(),
  });
  if (error) return { error: error.message };

  revalidatePath(`/invoices/${p.invoiceId}`);
  revalidatePath("/dashboard");
  revalidatePath("/invoices");
  return { ok: true, message: p.amountKobo === balance ? "Marked as paid in full" : "Part payment recorded" };
}

export async function undoPayment(paymentId: string, invoiceId: string) {
  await requireBusiness();
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_manual_payment", { p_payment_id: paymentId });
  if (error) return { ok: false as const, error: error.message };
  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/dashboard");
  return { ok: true as const };
}

export async function voidInvoice(invoiceId: string) {
  await requireBusiness();
  const supabase = await createClient();
  const { data: inv } = await supabase.from("invoices").select("status").eq("id", invoiceId).maybeSingle();
  const { error } = await supabase.rpc("void_invoice", { p_invoice_id: invoiceId });
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  if (inv?.status === "draft") redirect("/invoices");
  revalidatePath(`/invoices/${invoiceId}`);
  return { ok: true as const };
}

export async function sendReminderNow(invoiceId: string) {
  await requireBusiness();
  const supabase = await createClient();
  try {
    const sent = await sendInvoiceEmail(supabase, invoiceId, "reminder");
    if (!sent) return { ok: false as const, error: "This client has no email address. Send the link on WhatsApp instead." };
  } catch {
    return { ok: false as const, error: "We couldn't send the reminder. Please try again." };
  }
  await supabase.from("invoice_events").insert({ invoice_id: invoiceId, type: "reminded", meta: { channel: "email", auto: false } });
  revalidatePath(`/invoices/${invoiceId}`);
  return { ok: true as const };
}

/** Copies an invoice into a fresh draft dated today. */
export async function duplicateInvoice(invoiceId: string) {
  const business = await requireBusiness();
  const supabase = await createClient();
  const { data: inv } = await supabase.from("invoices").select("*").eq("id", invoiceId).single<Invoice>();
  if (!inv) return;
  const { data: items } = await supabase.from("invoice_items").select("*").eq("invoice_id", invoiceId).order("position");
  const { todayISO, addDaysISO } = await import("@/lib/format");
  const today = todayISO();
  const { data: copy } = await supabase
    .from("invoices")
    .insert({
      business_id: business.id,
      client_id: inv.client_id,
      issue_date: today,
      due_date: addDaysISO(today, business.default_due_days),
      currency: inv.currency,
      template: inv.template,
      vat_mode: inv.vat_mode,
      subtotal_kobo: inv.subtotal_kobo,
      discount_kobo: inv.discount_kobo,
      vat_kobo: inv.vat_kobo,
      shipping_kobo: inv.shipping_kobo,
      total_kobo: inv.total_kobo,
      notes: inv.notes,
    })
    .select("id")
    .single();
  if (!copy) return;
  if (items?.length) {
    await supabase.from("invoice_items").insert(
      (items as InvoiceItem[]).map((it) => ({
        invoice_id: copy.id,
        position: it.position,
        description: it.description,
        quantity: it.quantity,
        unit_price_kobo: it.unit_price_kobo,
        vat_rate: it.vat_rate,
        line_total_kobo: it.line_total_kobo,
        vat_kobo: it.vat_kobo,
      })),
    );
  }
  revalidatePath("/invoices");
  redirect(`/invoices/${copy.id}/edit`);
}
