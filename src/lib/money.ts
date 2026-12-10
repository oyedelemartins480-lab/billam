/**
 * Money helpers. All amounts are integer kobo (₦1 = 100 kobo) so that
 * totals never drift through floating-point rounding.
 */

export const VAT_RATE = 7.5;

export type VatMode = "off" | "exclusive" | "inclusive";

export type LineInput = {
  quantity: number;
  unitPriceKobo: number;
  /** Percentage, e.g. 7.5. Ignored when vatMode is "off". */
  vatRate: number;
};

export type LineResult = {
  lineTotalKobo: number;
  vatKobo: number;
};

export type TotalsInput = {
  lines: LineInput[];
  discountKobo?: number;
  shippingKobo?: number;
  vatMode: VatMode;
};

export type Totals = {
  lines: LineResult[];
  subtotalKobo: number;
  discountKobo: number;
  vatKobo: number;
  shippingKobo: number;
  totalKobo: number;
};

const clampInt = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0);

/**
 * Computes invoice totals.
 *
 * - The discount is shared across lines in proportion to each line's value,
 *   so VAT is charged on what the customer actually pays for.
 * - "exclusive": VAT is added on top of the discounted line value.
 * - "inclusive": prices already contain VAT; VAT is extracted, the total is unchanged.
 * - Shipping is not subject to VAT here.
 */
export function computeTotals({ lines, discountKobo = 0, shippingKobo = 0, vatMode }: TotalsInput): Totals {
  const lineTotals = lines.map((l) => clampInt(l.quantity * l.unitPriceKobo));
  const subtotalKobo = lineTotals.reduce((a, b) => a + b, 0);
  const discount = Math.min(clampInt(discountKobo), subtotalKobo);
  const shipping = clampInt(shippingKobo);

  // Share the discount out by line value; the last line takes the rounding remainder.
  let discountLeft = discount;
  const discountShares = lineTotals.map((t, i) => {
    if (i === lineTotals.length - 1) return discountLeft;
    const share = subtotalKobo === 0 ? 0 : Math.round((discount * t) / subtotalKobo);
    discountLeft -= share;
    return share;
  });

  const results: LineResult[] = lines.map((l, i) => {
    const base = lineTotals[i] - discountShares[i];
    const rate = vatMode === "off" ? 0 : Math.max(0, l.vatRate);
    let vat = 0;
    if (rate > 0) {
      vat = vatMode === "exclusive" ? Math.round((base * rate) / 100) : Math.round(base - base / (1 + rate / 100));
    }
    return { lineTotalKobo: lineTotals[i], vatKobo: vat };
  });

  const vatKobo = results.reduce((a, r) => a + r.vatKobo, 0);
  const totalKobo = subtotalKobo - discount + shipping + (vatMode === "exclusive" ? vatKobo : 0);

  return { lines: results, subtotalKobo, discountKobo: discount, vatKobo, shippingKobo: shipping, totalKobo };
}

export const CURRENCIES = ["NGN", "USD", "GBP", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** ₦12,500.00 */
export function formatMoney(kobo: number, currency: string = "NGN"): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(kobo / 100);
}

/** ₦12,500 — for stat cards where kobo are noise. */
export function formatMoneyShort(kobo: number, currency: string = "NGN"): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: 0,
  }).format(Math.round(kobo / 100));
}

/** Parses "12,500.50" or "₦12500" into kobo. Returns 0 for anything unparseable. */
export function toKobo(input: string | number): number {
  if (typeof input === "number") return clampInt(input * 100);
  const cleaned = input.replace(/[^0-9.]/g, "");
  if (!cleaned) return 0;
  const [whole, frac = ""] = cleaned.split(".");
  const kobo = Number(whole || "0") * 100 + Number((frac + "00").slice(0, 2));
  return clampInt(kobo);
}

/** 1250050 -> "12500.5" for editable inputs. */
export function fromKobo(kobo: number): string {
  const n = kobo / 100;
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, "");
}
