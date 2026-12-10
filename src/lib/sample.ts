import { computeTotals } from "./money";
import type { InvoiceView, TemplateId } from "./types";

const lines = [
  { description: "Event décor — full venue setup", quantity: 1, unitPriceKobo: 45_000_000, vatRate: 7.5 },
  { description: "Chiavari chairs (rental)", quantity: 120, unitPriceKobo: 150_000, vatRate: 7.5 },
  { description: "Floral centrepieces", quantity: 12, unitPriceKobo: 1_800_000, vatRate: 7.5 },
];

const totals = computeTotals({ lines, vatMode: "exclusive", discountKobo: 2_000_000, shippingKobo: 1_500_000 });

/** A realistic sample invoice used on the landing page and the /sample demo. */
export function sampleInvoice(template: TemplateId = "clean", brandColor = "#4F46E5"): InvoiceView {
  return {
    number: "INV-0042",
    status: "sent",
    issueDate: "2026-12-10",
    dueDate: "2026-12-24",
    currency: "NGN",
    template,
    vatMode: "exclusive",
    subtotalKobo: totals.subtotalKobo,
    discountKobo: totals.discountKobo,
    vatKobo: totals.vatKobo,
    shippingKobo: totals.shippingKobo,
    totalKobo: totals.totalKobo,
    amountPaidKobo: 0,
    notes: "Thank you for choosing us. 50% deposit secures your date.",
    business: {
      name: "Adaeze Events",
      email: "hello@adaezeevents.ng",
      phone: "0803 123 4567",
      address: "14 Admiralty Way, Lekki Phase 1, Lagos",
      rcNumber: "1234567",
      tin: "12345678-0001",
      logoUrl: null,
      brandColor,
      bankName: "GTBank",
      accountNumber: "0123456789",
      accountName: "Adaeze Events Ltd",
    },
    client: {
      name: "Chioma Okafor",
      email: "chioma@example.com",
      phone: "0812 345 6789",
      address: "Victoria Island, Lagos",
      tin: null,
    },
    items: lines.map((l, i) => ({ ...l, lineTotalKobo: totals.lines[i]!.lineTotalKobo })),
  };
}
