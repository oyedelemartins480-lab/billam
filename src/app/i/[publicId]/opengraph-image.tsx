import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getPublicInvoice } from "@/lib/public-invoice";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/format";

export const alt = "Invoice";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The WhatsApp / social preview card for an invoice link. */
export default async function Image({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  const data = await getPublicInvoice(publicId);
  const [regular, bold] = await Promise.all([
    readFile(join(process.cwd(), "public/fonts/PlusJakartaSans-400.ttf")),
    readFile(join(process.cwd(), "public/fonts/PlusJakartaSans-700.ttf")),
  ]);

  const brand = data?.business.brand_color ?? "#4F46E5";
  const name = data?.business.name ?? "Billam";
  const paid = data?.invoice.status === "paid";
  const balance = data ? Math.max(0, data.invoice.total_kobo - data.invoice.amount_paid_kobo) : 0;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#ffffff", fontFamily: "Jakarta" }}>
        <div style={{ height: 18, background: brand, display: "flex" }} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 80px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
            {data?.business.logo_url ? (
              <img src={data.business.logo_url} width={110} height={110} style={{ borderRadius: 20, objectFit: "contain" }} alt="" />
            ) : (
              <div
                style={{ width: 110, height: 110, borderRadius: 20, background: brand, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 48, fontWeight: 700 }}
              >
                {name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 30, color: "#64748b" }}>Invoice {data?.invoice.number ?? ""}</div>
              <div style={{ fontSize: 52, fontWeight: 700, color: "#0f172a", maxWidth: 820 }}>{name}</div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 30, color: "#64748b" }}>{paid ? "Paid in full" : "Amount due"}</div>
              <div style={{ fontSize: 96, fontWeight: 700, color: "#0f172a", letterSpacing: -2 }}>
                {data ? formatMoney(paid ? data.invoice.total_kobo : balance, data.invoice.currency) : ""}
              </div>
              {!paid && data && <div style={{ fontSize: 32, color: "#475569" }}>Due {formatDate(data.invoice.due_date)}</div>}
            </div>
            <div
              style={{ display: "flex", background: paid ? "#16a34a" : brand, color: "#fff", fontSize: 34, fontWeight: 700, padding: "22px 40px", borderRadius: 18 }}
            >
              {paid ? "Paid ✓" : "Pay online →"}
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Jakarta", data: regular, weight: 400, style: "normal" },
        { name: "Jakarta", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
}
