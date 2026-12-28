/**
 * Invoice templates. Every template renders the same data in the same order
 * (who, when, what, how much, how to pay); only the look changes. The web
 * paper (InvoicePaper) and the PDF (InvoicePdf) both read this list.
 */

export const TEMPLATE_IDS = ["clean", "bold", "classic", "modern", "minimal", "elegant", "corporate"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export type TemplateMeta = {
  id: TemplateId;
  name: string;
  /** One line shown in the picker. */
  blurb: string;
  /** Who it suits, for the landing page. */
  bestFor: string;
};

export const TEMPLATES: TemplateMeta[] = [
  { id: "clean", name: "Clean", blurb: "Brand rule, lots of air", bestFor: "Everyday invoicing" },
  { id: "bold", name: "Bold", blurb: "Colour header, big total", bestFor: "Creatives and vendors" },
  { id: "classic", name: "Classic", blurb: "Serif, bordered table", bestFor: "Formal clients" },
  { id: "modern", name: "Modern", blurb: "Side panel with your details", bestFor: "Agencies and studios" },
  { id: "minimal", name: "Minimal", blurb: "Quiet, almost no colour", bestFor: "Consultants and freelancers" },
  { id: "elegant", name: "Elegant", blurb: "Centred serif, fine rules", bestFor: "Events, fashion, beauty" },
  { id: "corporate", name: "Corporate", blurb: "Summary box, striped rows", bestFor: "B2B and government" },
];

export const isTemplateId = (v: unknown): v is TemplateId => typeof v === "string" && (TEMPLATE_IDS as readonly string[]).includes(v);

/** Mixes a #RRGGBB colour with white. amount 0 = colour, 1 = white. */
export function tint(hex: string, amount: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#f1f5f9";
  const n = parseInt(m[1]!, 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}
