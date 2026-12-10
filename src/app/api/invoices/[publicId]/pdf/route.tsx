import { join } from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import { InvoicePdf, registerPdfFonts } from "@/components/invoice/invoice-pdf";
import { getPublicInvoice, isPublicId } from "@/lib/public-invoice";
import { createClient } from "@/lib/supabase/server";
import { sampleInvoice } from "@/lib/sample";
import { invoiceToView, publicPayloadToView, type Business, type Client, type Invoice, type InvoiceItem, type InvoiceView } from "@/lib/types";

/**
 * Renders an invoice PDF. Sent invoices are public by link; drafts are only
 * available to their owner (row-level security decides).
 */
export async function GET(_request: Request, { params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  if (publicId !== "sample" && !isPublicId(publicId)) return new Response("Not found", { status: 404 });

  let view: InvoiceView | null = null;
  const pub = publicId === "sample" ? null : await getPublicInvoice(publicId);
  if (publicId === "sample") {
    view = sampleInvoice("clean");
  } else if (pub) {
    view = publicPayloadToView(pub);
  } else {
    const supabase = await createClient();
    const { data: inv } = await supabase.from("invoices").select("*").eq("public_id", publicId).maybeSingle<Invoice>();
    if (inv) {
      const [{ data: items }, { data: biz }, { data: client }] = await Promise.all([
        supabase.from("invoice_items").select("*").eq("invoice_id", inv.id),
        supabase.from("businesses").select("*").eq("id", inv.business_id).single<Business>(),
        inv.client_id ? supabase.from("clients").select("*").eq("id", inv.client_id).single<Client>() : Promise.resolve({ data: null }),
      ]);
      if (biz) view = invoiceToView(inv, (items ?? []) as InvoiceItem[], biz, client as Client | null);
    }
  }
  if (!view) return new Response("Not found", { status: 404 });

  registerPdfFonts(join(process.cwd(), "public", "fonts"));
  const buffer = await renderToBuffer(<InvoicePdf invoice={view} />);
  const filename = `${(view.number ?? "draft-invoice").replace(/[^A-Za-z0-9-]/g, "")}-${view.business.name.replace(/[^A-Za-z0-9]+/g, "-")}.pdf`;

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
