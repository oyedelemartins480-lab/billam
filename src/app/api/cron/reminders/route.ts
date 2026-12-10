import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { sendInvoiceEmail } from "@/lib/email";
import { serverEnv } from "@/lib/env";
import { todayISO } from "@/lib/format";

/**
 * Daily job (Vercel Cron): flags overdue invoices, then sends every reminder
 * that is due. Safe to re-run: each reminder is marked once it is handled.
 */
export async function GET(request: Request) {
  const secret = serverEnv().cronSecret;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: overdue, error: overdueError } = await admin.rpc("flag_overdue_invoices");
  if (overdueError) return NextResponse.json({ error: overdueError.message }, { status: 500 });

  const { data: due } = await admin
    .from("reminders")
    .select("id, invoice_id, invoices!inner(status)")
    .eq("status", "pending")
    .lte("scheduled_for", todayISO())
    .limit(200);

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const r of due ?? []) {
    const status = (r.invoices as unknown as { status: string }).status;
    if (["paid", "void", "draft"].includes(status)) {
      await admin.from("reminders").update({ status: "skipped" }).eq("id", r.id);
      skipped++;
      continue;
    }
    try {
      const delivered = await sendInvoiceEmail(admin, r.invoice_id, "reminder");
      await admin
        .from("reminders")
        .update({ status: delivered ? "sent" : "skipped", sent_at: delivered ? new Date().toISOString() : null })
        .eq("id", r.id);
      if (delivered) {
        await admin.from("invoice_events").insert({ invoice_id: r.invoice_id, type: "reminded", meta: { channel: "email", auto: true } });
        sent++;
      } else {
        skipped++;
      }
    } catch (e) {
      console.error("reminder failed", r.id, e);
      await admin.from("reminders").update({ status: "failed" }).eq("id", r.id);
      failed++;
    }
  }

  return NextResponse.json({ overdue, sent, skipped, failed });
}
