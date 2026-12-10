import { describe, expect, it } from "vitest";
import { computeTotals, formatMoney, fromKobo, toKobo } from "./money";

describe("computeTotals", () => {
  it("adds 7.5% VAT on top in exclusive mode", () => {
    const t = computeTotals({
      vatMode: "exclusive",
      lines: [{ quantity: 2, unitPriceKobo: 500_000, vatRate: 7.5 }],
    });
    expect(t.subtotalKobo).toBe(1_000_000);
    expect(t.vatKobo).toBe(75_000);
    expect(t.totalKobo).toBe(1_075_000);
  });

  it("extracts VAT without changing the total in inclusive mode", () => {
    const t = computeTotals({
      vatMode: "inclusive",
      lines: [{ quantity: 1, unitPriceKobo: 1_075_000, vatRate: 7.5 }],
    });
    expect(t.vatKobo).toBe(75_000);
    expect(t.totalKobo).toBe(1_075_000);
  });

  it("charges no VAT when VAT is off, whatever the line rate", () => {
    const t = computeTotals({
      vatMode: "off",
      lines: [{ quantity: 3, unitPriceKobo: 100_000, vatRate: 7.5 }],
    });
    expect(t.vatKobo).toBe(0);
    expect(t.totalKobo).toBe(300_000);
  });

  it("applies the discount before VAT and spreads it across lines", () => {
    const t = computeTotals({
      vatMode: "exclusive",
      discountKobo: 100_000,
      lines: [
        { quantity: 1, unitPriceKobo: 600_000, vatRate: 7.5 },
        { quantity: 1, unitPriceKobo: 400_000, vatRate: 0 },
      ],
    });
    // Line 1 base = 600,000 - 60,000 = 540,000 -> VAT 40,500. Line 2 is exempt.
    expect(t.vatKobo).toBe(40_500);
    expect(t.totalKobo).toBe(1_000_000 - 100_000 + 40_500);
  });

  it("never lets the discount exceed the subtotal", () => {
    const t = computeTotals({
      vatMode: "off",
      discountKobo: 9_999_999,
      lines: [{ quantity: 1, unitPriceKobo: 50_000, vatRate: 0 }],
    });
    expect(t.discountKobo).toBe(50_000);
    expect(t.totalKobo).toBe(0);
  });

  it("adds shipping without VAT", () => {
    const t = computeTotals({
      vatMode: "exclusive",
      shippingKobo: 250_000,
      lines: [{ quantity: 1, unitPriceKobo: 1_000_000, vatRate: 7.5 }],
    });
    expect(t.totalKobo).toBe(1_000_000 + 75_000 + 250_000);
  });

  it("rounds fractional quantities to whole kobo", () => {
    const t = computeTotals({
      vatMode: "off",
      lines: [{ quantity: 1.5, unitPriceKobo: 333_333, vatRate: 0 }],
    });
    expect(t.subtotalKobo).toBe(500_000);
  });

  it("handles an empty invoice", () => {
    const t = computeTotals({ vatMode: "exclusive", lines: [] });
    expect(t.totalKobo).toBe(0);
  });

  it("treats negative or invalid inputs as zero", () => {
    const t = computeTotals({
      vatMode: "exclusive",
      lines: [{ quantity: -2, unitPriceKobo: Number.NaN, vatRate: 7.5 }],
    });
    expect(t.totalKobo).toBe(0);
  });
});

describe("money formatting", () => {
  it("formats naira with kobo", () => {
    expect(formatMoney(1_250_050)).toBe("₦12,500.50");
  });

  it("parses user input to kobo", () => {
    expect(toKobo("12,500.5")).toBe(1_250_050);
    expect(toKobo("₦7,000")).toBe(700_000);
    expect(toKobo("")).toBe(0);
    expect(toKobo("abc")).toBe(0);
    expect(toKobo("10.999")).toBe(1_099);
  });

  it("round-trips kobo to an editable string", () => {
    expect(fromKobo(1_250_050)).toBe("12500.5");
    expect(fromKobo(700_000)).toBe("7000");
    expect(fromKobo(1_099)).toBe("10.99");
  });
});
