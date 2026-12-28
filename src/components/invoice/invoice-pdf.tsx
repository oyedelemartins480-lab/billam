import { Document, Font, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Style } from "@react-pdf/stylesheet";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { tint } from "@/lib/templates";
import type { InvoiceView, TemplateId } from "@/lib/types";

let registeredBase: string | null = null;

/**
 * Registers Plus Jakarta Sans (with the ₦ glyph, which standard PDF fonts lack).
 * `base` is a folder path on the server or a URL origin in the browser.
 * Serif templates use the built-in Times for words only; money stays in
 * Jakarta so the ₦ sign always renders.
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

const slate = { 900: "#0f172a", 800: "#1e293b", 600: "#475569", 500: "#64748b", 400: "#94a3b8", 300: "#cbd5e1", 200: "#e2e8f0", 100: "#f1f5f9", 50: "#f8fafc" };
const SERIF = "Times-Roman";
const SERIF_BOLD = "Times-Bold";

type TableStyle = "lines" | "grid" | "airy" | "striped";
const look: Record<TemplateId, { table: TableStyle; serif: boolean; labelBrand: boolean }> = {
  clean: { table: "lines", serif: false, labelBrand: false },
  bold: { table: "lines", serif: false, labelBrand: false },
  classic: { table: "grid", serif: true, labelBrand: false },
  modern: { table: "lines", serif: false, labelBrand: true },
  minimal: { table: "airy", serif: false, labelBrand: false },
  elegant: { table: "airy", serif: true, labelBrand: true },
  corporate: { table: "striped", serif: false, labelBrand: false },
};

const s = StyleSheet.create({
  page: { fontFamily: "Jakarta", fontSize: 9.5, color: slate[800], paddingBottom: 48, lineHeight: 1.45 },
  body: { paddingHorizontal: 40 },
  row: { flexDirection: "row" },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  strong: { fontWeight: 700, color: slate[900] },
  muted: { color: slate[600] },
});

type Ctx = { inv: InvoiceView; brand: string; soft: string; money: (k: number) => string; balance: number; serif: boolean; labelBrand: boolean };

export function InvoicePdf({ invoice }: { invoice: InvoiceView }) {
  const t: TemplateId = invoice.template in look ? invoice.template : "clean";
  const cfg = look[t];
  const brand = invoice.business.brandColor;
  const ctx: Ctx = {
    inv: invoice,
    brand,
    soft: tint(brand, 0.92),
    money: (k) => formatMoney(k, invoice.currency),
    balance: Math.max(0, invoice.totalKobo - invoice.amountPaidKobo),
    serif: cfg.serif,
    labelBrand: cfg.labelBrand,
  };
  const b = invoice.business;
  const padX = t === "minimal" || t === "elegant" ? 52 : 40;

  return (
    <Document title={`Invoice ${invoice.number ?? "draft"} — ${b.name}`} author={b.name} creator="Billam" producer="Billam">
      <Page size="A4" style={s.page}>
        {t === "modern" ? (
          <Modern c={ctx} />
        ) : (
          <>
            <Header c={ctx} t={t} padX={padX} />
            <View style={{ paddingHorizontal: padX }}>
              {t === "corporate" ? (
                <View style={{ marginTop: 22 }}>
                  <Client c={ctx} />
                </View>
              ) : (
                <Parties c={ctx} centered={t === "elegant"} />
              )}
              <Items c={ctx} style={cfg.table} />
              <Totals c={ctx} boxed={t === "corporate"} />
              <PayNotes c={ctx} />
            </View>
          </>
        )}
        <Footer c={ctx} centered={t === "elegant"} />
      </Page>
    </Document>
  );
}

/* ---------------------------------------------------------------- headers */

function Header({ c, t, padX }: { c: Ctx; t: TemplateId; padX: number }) {
  const { inv, brand, money, balance } = c;
  const b = inv.business;
  const number = inv.number ?? "Draft";
  const contact = [b.phone, b.email].filter(Boolean).join("  ·  ");

  if (t === "bold") {
    return (
      <View style={{ backgroundColor: brand, paddingHorizontal: padX, paddingTop: 32, paddingBottom: 28 }}>
        <View style={s.between}>
          <Mark c={c} inverted />
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ color: "#fff", fontSize: 8, fontWeight: 600, letterSpacing: 2 }}>INVOICE</Text>
            <Text style={{ color: "#fff", fontSize: 10 }}>{number}</Text>
          </View>
        </View>
        <Text style={{ color: "#fff", fontSize: 8, marginTop: 22, letterSpacing: 1 }}>AMOUNT DUE</Text>
        <Text style={{ color: "#fff", fontSize: 26, fontWeight: 700, lineHeight: 1.25, marginTop: 2 }}>{money(balance)}</Text>
        <Text style={{ color: "#fff", fontSize: 9, marginTop: 4 }}>Due {formatDate(inv.dueDate)}</Text>
      </View>
    );
  }

  if (t === "minimal") {
    return (
      <View style={{ paddingHorizontal: padX, paddingTop: 44 }}>
        <View style={s.between}>
          <View style={{ maxWidth: 300 }}>
            <Text style={{ fontSize: 10.5, fontWeight: 600, color: slate[900] }}>{b.name}</Text>
            {contact ? <Text style={{ fontSize: 8, color: slate[500] }}>{contact}</Text> : null}
            {b.address ? <Text style={{ fontSize: 8, color: slate[500] }}>{b.address}</Text> : null}
          </View>
          <Text style={{ fontSize: 8.5, color: slate[500] }}>{number}</Text>
        </View>
        <View style={[s.between, { alignItems: "flex-end", marginTop: 40 }]}>
          <View style={[s.row, { alignItems: "center", gap: 10 }]}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: brand }} />
            <Text style={{ fontSize: 34, color: slate[900], lineHeight: 1.1 }}>Invoice</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontSize: 7.5, color: slate[400], letterSpacing: 2 }}>AMOUNT DUE</Text>
            <Text style={{ fontSize: 17, fontWeight: 600, color: slate[900], lineHeight: 1.3 }}>{money(balance)}</Text>
          </View>
        </View>
      </View>
    );
  }

  if (t === "elegant") {
    const line = [b.address?.split("\n")[0], b.phone, b.email].filter(Boolean).join("   ·   ");
    return (
      <View style={{ paddingHorizontal: padX, paddingTop: 40, alignItems: "center" }}>
        <Logo c={c} size={36} />
        <Text style={{ fontFamily: SERIF, fontSize: 22, color: slate[900], marginTop: 8, lineHeight: 1.2 }}>{b.name}</Text>
        {line ? <Text style={{ fontSize: 7.5, color: slate[500], letterSpacing: 1.4, marginTop: 3 }}>{line.toUpperCase()}</Text> : null}
        <View style={{ width: 320, height: 4, borderTopWidth: 0.75, borderBottomWidth: 0.75, borderColor: brand, marginTop: 16 }} />
        <Text style={{ fontFamily: SERIF, fontSize: 10, color: brand, letterSpacing: 4, marginTop: 10 }}>
          INVOICE  <Text style={{ color: slate[400] }}>·</Text>  <Text style={{ fontFamily: "Jakarta", letterSpacing: 0, color: slate[600] }}>{number}</Text>
        </Text>
      </View>
    );
  }

  if (t === "corporate") {
    const cellBox = (label: string, value: string, strong?: boolean) => (
      <View style={{ width: "50%", padding: 6, backgroundColor: strong ? c.soft : slate[50], borderColor: slate[200], borderWidth: 0.5 }}>
        <Text style={{ fontSize: 6.5, fontWeight: 600, color: slate[500], letterSpacing: 0.8 }}>{label.toUpperCase()}</Text>
        <Text style={{ fontSize: 9.5, color: slate[900], fontWeight: strong ? 700 : 400 }}>{value}</Text>
      </View>
    );
    return (
      <View style={{ borderTopWidth: 6, borderTopColor: brand, paddingHorizontal: padX, paddingTop: 26 }}>
        <View style={s.between}>
          <Mark c={c} />
          <View style={{ width: 210, flexDirection: "row", flexWrap: "wrap", borderRadius: 4 }}>
            {cellBox("Invoice no.", number)}
            {cellBox("Amount due", money(balance), true)}
            {cellBox("Issued", formatDate(inv.issueDate))}
            {cellBox("Due", formatDate(inv.dueDate))}
          </View>
        </View>
      </View>
    );
  }

  const classic = t === "classic";
  return (
    <View style={{ paddingHorizontal: padX, paddingTop: 36, borderTopWidth: t === "clean" ? 4 : 0, borderTopColor: brand }}>
      <View style={classic ? { alignItems: "center" } : s.between}>
        <Mark c={c} centered={classic} />
        <View style={{ alignItems: classic ? "center" : "flex-end", marginTop: classic ? 10 : 0 }}>
          <Text style={{ color: brand, fontSize: classic ? 16 : 8, fontFamily: classic ? SERIF_BOLD : "Jakarta", fontWeight: 700, letterSpacing: 2, lineHeight: 1.3, marginBottom: classic ? 2 : 0 }}>
            INVOICE
          </Text>
          <Text style={{ color: slate[600], fontSize: 10 }}>{number}</Text>
        </View>
      </View>
      {classic && <View style={{ borderBottomWidth: 0.75, borderBottomColor: slate[400], marginTop: 16 }} />}
    </View>
  );
}

/* ----------------------------------------------------------------- modern */

function Modern({ c }: { c: Ctx }) {
  const { inv, money, balance, brand, soft } = c;
  const b = inv.business;
  return (
    <>
      <View fixed style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: "36%", backgroundColor: soft }} />
      <View style={s.row}>
        <View style={{ width: "36%", paddingHorizontal: 26, paddingTop: 36, gap: 18 }}>
          <View>
            <Logo c={c} size={40} />
            <Text style={{ fontSize: 12, fontWeight: 700, color: slate[900], marginTop: 8 }}>{b.name}</Text>
            {b.phone || b.email ? <Text style={{ fontSize: 8, color: slate[600] }}>{[b.phone, b.email].filter(Boolean).join("  ·  ")}</Text> : null}
            {b.address ? <Text style={{ fontSize: 8, color: slate[600] }}>{b.address}</Text> : null}
          </View>
          <Client c={c} />
          <View>
            <Label c={c}>Issued</Label>
            <Text style={{ color: slate[900] }}>{formatDate(inv.issueDate)}</Text>
          </View>
          <View>
            <Label c={c}>Due</Label>
            <Text style={{ color: slate[900] }}>{formatDate(inv.dueDate)}</Text>
          </View>
          {b.accountNumber ? (
            <View>
              <Label c={c}>Pay by bank transfer</Label>
              <Text style={{ color: slate[900] }}>{b.bankName}</Text>
              <Text style={{ fontSize: 12, fontWeight: 700, color: slate[900], letterSpacing: 0.5 }}>{b.accountNumber}</Text>
              <Text style={s.muted}>{b.accountName}</Text>
            </View>
          ) : null}
        </View>
        <View style={{ width: "64%", paddingHorizontal: 28, paddingTop: 36 }}>
          <View style={s.between}>
            <View>
              <Text style={{ fontSize: 24, fontWeight: 700, color: brand, lineHeight: 1.2 }}>Invoice</Text>
              <Text style={{ fontSize: 9, color: slate[500] }}>{inv.number ?? "Draft"}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ fontSize: 7.5, fontWeight: 600, color: slate[500], letterSpacing: 0.8 }}>AMOUNT DUE</Text>
              <Text style={{ fontSize: 15, fontWeight: 700, color: slate[900], lineHeight: 1.3 }}>{money(balance)}</Text>
            </View>
          </View>
          <Items c={c} style="lines" narrow />
          <Totals c={c} />
          {inv.notes ? (
            <View style={{ marginTop: 22, paddingTop: 14, borderTopWidth: 0.75, borderTopColor: slate[200] }} wrap={false}>
              <Label c={c}>Notes</Label>
              <Text style={s.muted}>{inv.notes}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </>
  );
}

/* ---------------------------------------------------------- shared blocks */

function Label({ c, children }: { c: Ctx; children: string }) {
  return (
    <Text
      style={{
        fontSize: 7.5,
        fontWeight: 600,
        color: c.labelBrand ? c.brand : slate[500],
        letterSpacing: 1,
        marginBottom: 3,
        fontFamily: c.serif ? SERIF : "Jakarta",
      }}
    >
      {children.toUpperCase()}
    </Text>
  );
}

function Client({ c }: { c: Ctx }) {
  const cl = c.inv.client;
  return (
    <View>
      <Label c={c}>Billed to</Label>
      {cl ? (
        <>
          <Text style={s.strong}>{cl.name}</Text>
          {cl.address ? <Text style={s.muted}>{cl.address}</Text> : null}
          {cl.email ? <Text style={s.muted}>{cl.email}</Text> : null}
          {cl.phone ? <Text style={s.muted}>{cl.phone}</Text> : null}
          {cl.tin ? <Text style={s.muted}>TIN {cl.tin}</Text> : null}
        </>
      ) : (
        <Text style={{ color: slate[400] }}>—</Text>
      )}
    </View>
  );
}

function Parties({ c, centered }: { c: Ctx; centered?: boolean }) {
  const align: Style = centered ? { alignItems: "center" } : {};
  return (
    <View style={[s.row, { marginTop: 26, gap: 20 }]}>
      <View style={[{ flex: 1.4 }, align]}>
        <Client c={c} />
      </View>
      <View style={[{ flex: 1 }, align]}>
        <Label c={c}>Issued</Label>
        <Text style={{ color: slate[900] }}>{formatDate(c.inv.issueDate)}</Text>
      </View>
      <View style={[{ flex: 1 }, align]}>
        <Label c={c}>Due</Label>
        <Text style={{ color: slate[900] }}>{formatDate(c.inv.dueDate)}</Text>
      </View>
    </View>
  );
}

function Items({ c, style, narrow }: { c: Ctx; style: TableStyle; narrow?: boolean }) {
  const { inv, money, brand } = c;
  // The Modern main column is narrower, so money columns get more room there.
  const cols = narrow ? { desc: "38%", qty: "10%", price: "26%", amount: "26%" } : { desc: "52%", qty: "10%", price: "19%", amount: "19%" };
  const grid = style === "grid";
  const cell: Style = grid ? { borderWidth: 0.75, borderColor: slate[400], paddingHorizontal: 6, paddingVertical: 5 } : {};
  const thColor = style === "striped" ? "#ffffff" : style === "airy" ? slate[400] : slate[500];
  const th: Style = { fontSize: 7.5, fontWeight: 600, color: thColor, letterSpacing: 0.8, fontFamily: c.serif && style === "airy" ? SERIF : "Jakarta" };
  const head: Style =
    style === "striped"
      ? { backgroundColor: brand, paddingHorizontal: 6 }
      : style === "grid"
        ? { backgroundColor: slate[50] }
        : style === "airy"
          ? { borderBottomWidth: 0.9, borderBottomColor: slate[800] }
          : { borderBottomWidth: 0.75, borderBottomColor: slate[200] };
  const rowStyle = (i: number): Style =>
    style === "striped"
      ? { backgroundColor: i % 2 ? slate[50] : "#ffffff", paddingHorizontal: 6 }
      : style === "airy"
        ? { borderBottomWidth: 0.5, borderBottomColor: slate[200], borderBottomStyle: "dotted" }
        : style === "lines"
          ? { borderBottomWidth: 0.5, borderBottomColor: slate[100] }
          : {};
  const padV = grid ? 0 : style === "airy" ? 10 : 7;

  return (
    <View style={{ marginTop: 26 }}>
      <View style={[s.row, { paddingVertical: grid ? 0 : 6 }, head]}>
        <Text style={[th, cell, { width: cols.desc }]}>DESCRIPTION</Text>
        <Text style={[th, cell, { width: cols.qty, textAlign: "right" }]}>QTY</Text>
        <Text style={[th, cell, { width: cols.price, textAlign: "right" }]}>PRICE</Text>
        <Text style={[th, cell, { width: cols.amount, textAlign: "right" }]}>AMOUNT</Text>
      </View>
      {inv.items.map((it, i) => (
        <View key={i} wrap={false} style={[s.row, { paddingVertical: padV }, rowStyle(i), narrow ? { fontSize: 8.5 } : {}]}>
          <Text style={[cell, { width: cols.desc, color: slate[900], paddingRight: 6 }]}>{it.description}</Text>
          <Text style={[cell, { width: cols.qty, textAlign: "right" }]}>{String(it.quantity)}</Text>
          <Text style={[cell, { width: cols.price, textAlign: "right" }]}>{money(it.unitPriceKobo)}</Text>
          <Text style={[cell, { width: cols.amount, textAlign: "right", color: slate[900], fontWeight: 600 }]}>{money(it.lineTotalKobo)}</Text>
        </View>
      ))}
    </View>
  );
}

function Totals({ c, boxed }: { c: Ctx; boxed?: boolean }) {
  const { inv, money, balance, soft } = c;
  const row = (label: string, value: string) => (
    <View style={s.between}>
      <Text style={s.muted}>{label}</Text>
      <Text style={{ color: slate[900] }}>{value}</Text>
    </View>
  );
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginTop: 16 }} wrap={false}>
      {inv.status === "paid" ? <PaidStamp /> : <View />}
      <View style={[{ width: 220, gap: 3 }, boxed ? { backgroundColor: slate[50], borderWidth: 0.75, borderColor: slate[200], borderRadius: 4, padding: 10 } : {}]}>
        {row("Subtotal", money(inv.subtotalKobo))}
        {inv.discountKobo > 0 && row("Discount", `−${money(inv.discountKobo)}`)}
        {inv.vatMode !== "off" && row(inv.vatMode === "inclusive" ? "VAT 7.5% (included)" : "VAT 7.5%", money(inv.vatKobo))}
        {inv.shippingKobo > 0 && row("Delivery", money(inv.shippingKobo))}
        <View style={[s.between, { borderTopWidth: 0.75, borderTopColor: slate[300], paddingTop: 6, marginTop: 4 }]}>
          <Text style={{ fontWeight: 700, color: slate[900], fontFamily: c.serif ? SERIF_BOLD : "Jakarta" }}>Total</Text>
          <Text style={{ fontSize: 13, fontWeight: 700, color: slate[900], lineHeight: 1.3 }}>{money(inv.totalKobo)}</Text>
        </View>
        {inv.amountPaidKobo > 0 && (
          <>
            {row("Paid", `−${money(inv.amountPaidKobo)}`)}
            <View style={[s.between, { backgroundColor: soft, padding: 6, borderRadius: 4 }]}>
              <Text style={s.strong}>Balance due</Text>
              <Text style={s.strong}>{money(balance)}</Text>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

function PayNotes({ c }: { c: Ctx }) {
  const b = c.inv.business;
  if (!b.accountNumber && !c.inv.notes) return null;
  return (
    <View style={[s.row, { marginTop: 26, paddingTop: 16, borderTopWidth: 0.75, borderTopColor: slate[200], gap: 24 }]} wrap={false}>
      {b.accountNumber ? (
        <View style={{ flex: 1 }}>
          <Label c={c}>Pay by bank transfer</Label>
          <Text style={{ color: slate[900] }}>{b.bankName}</Text>
          <Text style={{ fontSize: 12, fontWeight: 700, color: slate[900], letterSpacing: 0.5 }}>{b.accountNumber}</Text>
          <Text style={s.muted}>{b.accountName}</Text>
        </View>
      ) : null}
      {c.inv.notes ? (
        <View style={{ flex: 1 }}>
          <Label c={c}>Notes</Label>
          <Text style={s.muted}>{c.inv.notes}</Text>
        </View>
      ) : null}
    </View>
  );
}

function Logo({ c, size, inverted }: { c: Ctx; size: number; inverted?: boolean }) {
  const b = c.inv.business;
  return b.logoUrl ? (
    // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt
    <Image src={b.logoUrl} style={{ width: size, height: size, objectFit: "contain", backgroundColor: inverted ? "#fff" : undefined, borderRadius: 6 }} />
  ) : (
    <View style={{ width: size, height: size, borderRadius: 6, backgroundColor: inverted ? "rgba(255,255,255,0.2)" : c.brand, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: "#fff", fontWeight: 700, fontSize: size * 0.36 }}>{initials(b.name)}</Text>
    </View>
  );
}

function Mark({ c, inverted, centered }: { c: Ctx; inverted?: boolean; centered?: boolean }) {
  const b = c.inv.business;
  const contact = [b.phone, b.email].filter(Boolean).join("  ·  ");
  const color = inverted ? "#fff" : slate[500];
  return (
    <View style={[s.row, { alignItems: "center", gap: 10 }, centered ? { flexDirection: "column" } : {}]}>
      <Logo c={c} size={40} inverted={inverted} />
      <View style={[{ maxWidth: 260 }, centered ? { alignItems: "center" } : {}]}>
        <Text style={{ fontSize: 12, fontWeight: 700, color: inverted ? "#fff" : slate[900] }}>{b.name}</Text>
        {contact ? <Text style={{ fontSize: 8, color }}>{contact}</Text> : null}
        {b.address ? <Text style={{ fontSize: 8, color }}>{b.address}</Text> : null}
      </View>
    </View>
  );
}

/** Sits in the empty space beside the totals, so it never covers anything. */
function PaidStamp() {
  return (
    <View style={{ marginTop: 14, marginLeft: 6, transform: "rotate(-10deg)", borderWidth: 2.5, borderColor: "#16a34a", borderRadius: 4, paddingHorizontal: 12, paddingVertical: 4 }}>
      <Text style={{ color: "#16a34a", fontSize: 18, fontWeight: 700, letterSpacing: 3 }}>PAID</Text>
    </View>
  );
}

function Footer({ c, centered }: { c: Ctx; centered?: boolean }) {
  const b = c.inv.business;
  const ids = [b.rcNumber && `RC ${b.rcNumber}`, b.tin && `TIN ${b.tin}`].filter(Boolean).join("  ·  ");
  return (
    <View
      fixed
      style={[
        { position: "absolute", bottom: 22, left: 40, right: 40, fontSize: 7.5, color: slate[400] },
        centered ? { alignItems: "center", gap: 2 } : { flexDirection: "row", justifyContent: "space-between" },
      ]}
    >
      <Text>{ids}</Text>
      <Text render={({ pageNumber, totalPages }) => (totalPages > 1 ? `Page ${pageNumber} of ${totalPages}  ·  Made with Billam` : "Made with Billam")} />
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
