import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { env, serverEnv } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { dueLabel, formatDate } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/server";
import type { Business, Client, Invoice } from "@/lib/types";

type Kind = "invoice" | "reminder";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

async function deliver(to: string, subject: string, html: string, replyTo?: string | null) {
  const { resendApiKey, emailFrom } = serverEnv();
  if (!resendApiKey) {
    console.info(`[email:dev] to=${to} subject="${subject}" (set RESEND_API_KEY to send for real)`);
    return { skipped: true };
  }
  const resend = new Resend(resendApiKey);
  const { error } = await resend.emails.send({ from: emailFrom, to, subject, html, replyTo: replyTo ?? undefined });
  if (error) throw new Error(error.message);
  return { skipped: false };
}

function layout(brand: string, businessName: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f3f4f6;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="height:6px;background:${brand}"></td></tr>
<tr><td style="padding:28px 28px 8px;font-size:15px;font-weight:700">${esc(businessName)}</td></tr>
<tr><td style="padding:0 28px 28px;font-size:15px;line-height:1.6">${body}</td></tr>
</table>
<p style="font-size:12px;color:#94a3b8;margin:16px 0 0">Sent with Billam</p>
</td></tr></table></body></html>`;
}

function button(href: string, label: string, brand: string) {
  return `<a href="${href}" style="display:inline-block;background:${brand};color:#ffffff;text-decoration:none;font-weight:600;padding:14px 22px;border-radius:10px">${esc(label)}</a>`;
}

/** Emails an invoice (or a reminder about it) to the client. Returns false when there is no email to send to. */
export async function sendInvoiceEmail(supabase: SupabaseClient, invoiceId: string, kind: Kind): Promise<boolean> {
  const { data: inv } = await supabase.from("invoices").select("*").eq("id", invoiceId).single<Invoice>();
  if (!inv?.client_id) return false;
  const [{ data: biz }, { data: client }] = await Promise.all([
    supabase.from("businesses").select("*").eq("id", inv.business_id).single<Business>(),
    supabase.from("clients").select("*").eq("id", inv.client_id).single<Client>(),
  ]);
  if (!biz || !client?.email) return false;

  const balance = Math.max(0, Number(inv.total_kobo) - Number(inv.amount_paid_kobo));
  const amount = formatMoney(balance, inv.currency);
  const link = `${env.appUrl}/i/${inv.public_id}`;
  const first = esc(client.name.split(" ")[0] ?? client.name);

  const subject =
    kind === "invoice"
      ? `Invoice ${inv.number} from ${biz.name} · ${amount}`
      : `Reminder: invoice ${inv.number} from ${biz.name} · ${dueLabel(inv.status, inv.due_date).toLowerCase()}`;

  const intro =
    kind === "invoice"
      ? `Hi ${first},<br><br>${esc(biz.name)} has sent you invoice <b>${esc(inv.number ?? "")}</b> for <b>${amount}</b>, due on ${formatDate(inv.due_date)}.`
      : `Hi ${first},<br><br>A friendly reminder that invoice <b>${esc(inv.number ?? "")}</b> for <b>${amount}</b> is ${esc(dueLabel(inv.status, inv.due_date).toLowerCase())}.`;

  const html = layout(
    biz.brand_color,
    biz.name,
    `${intro}<br><br>You can view it and pay by card, transfer or USSD here:<br><br>${button(link, "View and pay invoice", biz.brand_color)}<br><br><span style="color:#64748b;font-size:13px">Questions? Just reply to this email.</span>`,
  );

  await deliver(client.email, subject, html, biz.email);
  return true;
}

export async function sendReceiptEmail(invoiceId: string, receiptPublicId: string) {
  const admin = createAdminClient();
  const { data: inv } = await admin.from("invoices").select("*").eq("id", invoiceId).single<Invoice>();
  if (!inv?.client_id) return;
  const [{ data: biz }, { data: client }, { data: pay }] = await Promise.all([
    admin.from("businesses").select("*").eq("id", inv.business_id).single<Business>(),
    admin.from("clients").select("*").eq("id", inv.client_id).single<Client>(),
    admin.from("payments").select("amount_kobo").eq("receipt_public_id", receiptPublicId).single<{ amount_kobo: number }>(),
  ]);
  if (!biz || !client?.email || !pay) return;

  const amount = formatMoney(Number(pay.amount_kobo), inv.currency);
  const html = layout(
    biz.brand_color,
    biz.name,
    `Hi ${esc(client.name.split(" ")[0] ?? client.name)},<br><br>We've received your payment of <b>${amount}</b> for invoice <b>${esc(inv.number ?? "")}</b>. Thank you!<br><br>${button(`${env.appUrl}/r/${receiptPublicId}`, "View receipt", biz.brand_color)}`,
  );
  await deliver(client.email, `Receipt for ${amount} · ${biz.name}`, html, biz.email);
}
