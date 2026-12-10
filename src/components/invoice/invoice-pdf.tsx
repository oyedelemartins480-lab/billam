import { Document, Font, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/format";
import type { InvoiceView } from "@/lib/types";

let registeredBase: string | null = null;

/**
 * Registers Plus Jakarta Sans (with the ₦ glyph, which standard PDF fonts lack).
 * `base` is a folder path on the server or a URL origin in the browser.
 */
export function registerPdfFonts(base: string) {
  if (registeredBase === base) return;
  Font.register({
    family: "Jakarta",
    fonts: [
      { src: `${base}/PlusJakartaSans-400.ttf`, fontWeight: 400 },
      { src: `${base}/PlusJakartaSans-600.ttf`, fontWeight: 600 },
      { src: `${base}/PlusJakartaSans-700.ttf`, fontWeight: 700 },
    ],
  });
  Font.registerHyphenationCallback((word) => [word]);
  registeredBase = base;
}

const slate = { 900: "#0f172a", 800: "#1e293b", 600: "#475569", 500: "#64748b", 400: "#94a3b8", 200: "#e2e8f0", 100: "#f1f5f9", 50: "#f8fafc" };

const s = StyleSheet.create({
  page: { fontFamily: "Jakarta", fontSize: 9.5, color: slate[800], paddingBottom: 48, lineHeight: 1.45 },
  body: { paddingHorizontal: 40 },
  row: { flexDirection: "row" },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  label: { fontSize: 7.5, fontWeight: 600, color: slate[500], letterSpacing: 1, textTransform: "uppercase", marginBottom: 3 },
  strong: { fontWeight: 700, color: slate[900] },
  muted: { color: slate[600] },
  th: { fontSize: 7.5, fontWeight: 600, color: slate[500], letterSpacing: 0.8, textTransform: "uppercase" },
  mono: { fontFamily: "Courier" },
});

export function InvoicePdf({ invoice }: { invoice: InvoiceView }) {
  const brand = invoice.business.brandColor;
  const t = invoice.template;
  const money = (k: number) => formatMoney(k, invoice.currency);
  const balance = Math.max(0, invoice.totalKobo - invoice.amountPaidKobo);
  const b = invoice.business;
  const contact = [b.phone, b.email].filter(Boolean).join("  ·  ");
  const footer = [b.rcNumber && `RC ${b.rcNumber}`, b.tin && `TIN ${b.tin}`].filter(Boolean).join("  ·  ");
  const cols = { desc: "52%", qty: "10%", price: "19%", amount: "19%" } as const;
  const cell = t === "classic" ? { borderWidth: 0.75, borderColor: slate[400], paddingHorizontal: 6 } : {};

  const mark = (inverted: boolean) => (
    <View style={[s.row, { alignItems: "center", gap: 10 }]}>
      {b.logoUrl ? (
        // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt
        <Image src={b.logoUrl} style={{ width: 40, height: 40, objectFit: "contain", backgroundColor: inverted ? "#fff" : undefined, borderRadius: 6 }} />
      ) : (
        <View style={{ width: 40, height: 40, borderRadius: 6, backgroundColor: inverted ? "rgba(255,255,255,0.2)" : brand, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#fff", fontWeight: 700, fontSize: 14 }}>{initials(b.name)}</Text>
        </View>
      )}
      <View style={{ maxWidth: 260 }}>
        <Text style={{ fontSize: 12, fontWeight: 700, color: inverted ? "#fff" : slate[900] }}>{b.name}</Text>
        {contact ? <Text style={{ fontSize: 8, color: inverted ? "#fff" : slate[500] }}>{contact}</Text> : null}
        {b.address ? <Text style={{ fontSize: 8, color: inverted ? "#fff" : slate[500] }}>{b.address}</Text> : null}
      </View>
    </View>
  );

  return (
    <Document title={`Invoice ${invoice.number ?? "draft"} — ${b.name}`} author={b.name} creator="Billam" producer="Billam">
      <Page size="A4" style={s.page}>
        {t === "bold" ? (
          <View style={{ backgroundColor: brand, paddingHorizontal: 40, paddingTop: 32, paddingBottom: 28 }}>
            <View style={s.between}>
              {mark(true)}
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ color: "#fff", fontSize: 8, fontWeight: 600, letterSpacing: 2 }}>INVOICE</Text>
                <Text style={{ color: "#fff", fontSize: 10 }}>{invoice.number ?? "Draft"}</Text>
              </View>
            </View>
            <Text style={{ color: "#fff", fontSize: 8, marginTop: 22, letterSpacing: 1 }}>AMOUNT DUE</Text>
            <Text style={{ color: "#fff", fontSize: 26, fontWeight: 700, lineHeight: 1.25, marginTop: 2 }}>{money(balance)}</Text>
            <Text style={{ color: "#fff", fontSize: 9, marginTop: 4 }}>Due {formatDate(invoice.dueDate)}</Text>
          </View>
        ) : (
          <View style={{ paddingHorizontal: 40, paddingTop: 36, borderTopWidth: t === "clean" ? 4 : 0, borderTopColor: brand }}>
            <View style={t === "classic" ? { alignItems: "center" } : s.between}>
              {mark(false)}
              <View style={{ alignItems: t === "classic" ? "center" : "flex-end", marginTop: t === "classic" ? 10 : 0 }}>
                <Text style={{ color: brand, fontSize: t === "classic" ? 16 : 8, fontWeight: 700, letterSpacing: 2, lineHeight: 1.3, marginBottom: t === "classic" ? 2 : 0 }}>INVOICE</Text>
                <Text style={{ color: slate[600], fontSize: 10 }}>{invoice.number ?? "Draft"}</Text>
              </View>
            </View>
            {t === "classic" && <View style={{ borderBottomWidth: 0.75, borderBottomColor: slate[400], marginTop: 16 }} />}
          </View>
        )}

        <View style={s.body}>
          <View style={[s.row, { marginTop: 24, gap: 20 }]}>
            <View style={{ flex: 1.4 }}>
              <Text style={s.label}>Billed to</Text>
              {invoice.client ? (
                <>
                  <Text style={s.strong}>{invoice.client.name}</Text>
                  {invoice.client.address ? <Text style={s.muted}>{invoice.client.address}</Text> : null}
                  {invoice.client.email ? <Text style={s.muted}>{invoice.client.email}</Text> : null}
                  {invoice.client.phone ? <Text style={s.muted}>{invoice.client.phone}</Text> : null}
                  {invoice.client.tin ? <Text style={s.muted}>TIN {invoice.client.tin}</Text> : null}
                </>
              ) : (
                <Text style={{ color: slate[400] }}>—</Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Issued</Text>
              <Text style={{ color: slate[900] }}>{formatDate(invoice.issueDate)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Due</Text>
              <Text style={{ color: slate[900] }}>{formatDate(invoice.dueDate)}</Text>
            </View>
          </View>

          <View style={{ marginTop: 26 }}>
            <View
              style={[
                s.row,
                { paddingVertical: 6 },
                t === "classic" ? { backgroundColor: slate[50] } : { borderBottomWidth: 0.75, borderBottomColor: slate[200] },
              ]}
            >
              <Text style={[s.th, cell, { width: cols.desc }]}>Description</Text>
              <Text style={[s.th, cell, { width: cols.qty, textAlign: "right" }]}>Qty</Text>
              <Text style={[s.th, cell, { width: cols.price, textAlign: "right" }]}>Price</Text>
              <Text style={[s.th, cell, { width: cols.amount, textAlign: "right" }]}>Amount</Text>
            </View>
            {invoice.items.map((it, i) => (
              <View
                key={i}
                wrap={false}
                style={[s.row, { paddingVertical: t === "classic" ? 0 : 7 }, t !== "classic" ? { borderBottomWidth: 0.5, borderBottomColor: slate[100] } : {}]}
              >
                <Text style={[cell, { width: cols.desc, color: slate[900], paddingVertical: t === "classic" ? 5 : 0, paddingRight: 6 }]}>{it.description}</Text>
                <Text style={[cell, { width: cols.qty, textAlign: "right", paddingVertical: t === "classic" ? 5 : 0 }]}>{String(it.quantity)}</Text>
                <Text style={[cell, { width: cols.price, textAlign: "right", paddingVertical: t === "classic" ? 5 : 0 }]}>{money(it.unitPriceKobo)}</Text>
                <Text style={[cell, { width: cols.amount, textAlign: "right", color: slate[900], fontWeight: 600, paddingVertical: t === "classic" ? 5 : 0 }]}>
                  {money(it.lineTotalKobo)}
                </Text>
              </View>
            ))}
          </View>

          <View style={{ alignItems: "flex-end", marginTop: 16 }} wrap={false}>
            <View style={{ width: 220, gap: 3 }}>
              <TotalRow label="Subtotal" value={money(invoice.subtotalKobo)} />
              {invoice.discountKobo > 0 && <TotalRow label="Discount" value={`−${money(invoice.discountKobo)}`} />}
              {invoice.vatMode !== "off" && (
                <TotalRow label={invoice.vatMode === "inclusive" ? "VAT 7.5% (included)" : "VAT 7.5%"} value={money(invoice.vatKobo)} />
              )}
              {invoice.shippingKobo > 0 && <TotalRow label="Delivery" value={money(invoice.shippingKobo)} />}
              <View style={[s.between, { borderTopWidth: 0.75, borderTopColor: slate[200], paddingTop: 6, marginTop: 4 }]}>
                <Text style={s.strong}>Total</Text>
                <Text style={{ fontSize: 13, fontWeight: 700, color: slate[900], lineHeight: 1.3 }}>{money(invoice.totalKobo)}</Text>
              </View>
              {invoice.amountPaidKobo > 0 && (
                <>
                  <TotalRow label="Paid" value={`−${money(invoice.amountPaidKobo)}`} />
                  <View style={[s.between, { backgroundColor: slate[100], padding: 6, borderRadius: 4 }]}>
                    <Text style={s.strong}>Balance due</Text>
                    <Text style={s.strong}>{money(balance)}</Text>
                  </View>
                </>
              )}
            </View>
          </View>

          {(b.accountNumber || invoice.notes) && (
            <View style={[s.row, { marginTop: 26, paddingTop: 16, borderTopWidth: 0.75, borderTopColor: slate[200], gap: 24 }]} wrap={false}>
              {b.accountNumber ? (
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>Pay by bank transfer</Text>
                  <Text style={{ color: slate[900] }}>{b.bankName}</Text>
                  <Text style={{ fontSize: 12, fontWeight: 700, color: slate[900], letterSpacing: 0.5 }}>{b.accountNumber}</Text>
                  <Text style={s.muted}>{b.accountName}</Text>
                </View>
              ) : null}
              {invoice.notes ? (
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>Notes</Text>
                  <Text style={s.muted}>{invoice.notes}</Text>
                </View>
              ) : null}
            </View>
          )}
        </View>

        {invoice.status === "paid" && (
          <View
            fixed
            style={{ position: "absolute", top: 110, right: 50, transform: "rotate(-12deg)", borderWidth: 2.5, borderColor: "#16a34a", borderRadius: 4, paddingHorizontal: 10, paddingVertical: 3 }}
          >
            <Text style={{ color: "#16a34a", fontSize: 16, fontWeight: 700, letterSpacing: 3 }}>PAID</Text>
          </View>
        )}

        <View fixed style={[s.between, { position: "absolute", bottom: 22, left: 40, right: 40, fontSize: 7.5, color: slate[400] }]}>
          <Text>{footer}</Text>
          <Text render={({ pageNumber, totalPages }) => (totalPages > 1 ? `Page ${pageNumber} of ${totalPages}  ·  Made with Billam` : "Made with Billam")} />
        </View>
      </Page>
    </Document>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.between}>
      <Text style={s.muted}>{label}</Text>
      <Text style={{ color: slate[900] }}>{value}</Text>
    </View>
  );
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "B"
  );
}
