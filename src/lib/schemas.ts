import { z } from "zod";
import { TEMPLATE_IDS } from "./templates";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

const optionalEmail = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v.toLowerCase()))
  .pipe(z.email("Enter a valid email address").nullable())
  .nullable()
  .optional();

export const BusinessSchema = z.object({
  name: z.string().trim().min(1, "Enter your business name").max(120),
  email: optionalEmail,
  phone: optionalText(30),
  address: optionalText(300),
  rc_number: optionalText(20),
  tin: optionalText(30),
  brand_color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Pick a colour")
    .default("#4F46E5"),
  vat_registered: z.boolean().default(false),
  vat_mode: z.enum(["off", "exclusive", "inclusive"]).default("off"),
  bank_name: optionalText(80),
  account_number: z
    .string()
    .trim()
    .transform((v) => v.replace(/\s/g, ""))
    .refine((v) => v === "" || /^\d{10}$/.test(v), "Account numbers have 10 digits")
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
  account_name: optionalText(120),
  invoice_prefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{1,8}$/, "Use up to 8 letters, numbers or dashes")
    .default("INV"),
  default_due_days: z.coerce.number().int().min(0).max(365).default(14),
  default_template: z.enum(TEMPLATE_IDS).default("clean"),
  default_notes: optionalText(1000),
  reminders_enabled: z.boolean().default(true),
});
export type BusinessInput = z.input<typeof BusinessSchema>;

export const ClientSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Enter the client's name").max(120),
  email: optionalEmail,
  phone: optionalText(30),
  address: optionalText(300),
  tin: optionalText(30),
});

export const ItemSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Enter a name").max(160),
  description: optionalText(500),
  unit_price_kobo: z.coerce.number().int().min(0).max(100_000_000_000),
  vat_applicable: z.boolean().default(true),
});

export const DraftLineSchema = z.object({
  description: z.string().trim().max(300),
  quantity: z.coerce.number().positive("Quantity must be more than 0").max(1_000_000),
  unitPriceKobo: z.coerce.number().int().min(0).max(100_000_000_000),
  vatRate: z.coerce.number().min(0).max(100),
});

export const DraftSchema = z.object({
  id: z.uuid().optional(),
  clientId: z.uuid().nullable().optional(),
  newClient: z
    .object({ name: z.string().trim().min(1).max(120), email: optionalEmail, phone: optionalText(30) })
    .nullable()
    .optional(),
  issueDate: z.iso.date(),
  dueDate: z.iso.date(),
  currency: z.enum(["NGN", "USD", "GBP", "EUR"]).default("NGN"),
  template: z.enum(TEMPLATE_IDS),
  vatMode: z.enum(["off", "exclusive", "inclusive"]),
  discountKobo: z.coerce.number().int().min(0).default(0),
  shippingKobo: z.coerce.number().int().min(0).default(0),
  notes: optionalText(1000),
  lines: z.array(DraftLineSchema).max(100),
});
export type DraftInput = z.input<typeof DraftSchema>;

export const PaymentSchema = z.object({
  invoiceId: z.uuid(),
  amountKobo: z.coerce.number().int().positive("Enter an amount"),
  method: z.enum(["transfer", "cash", "pos", "other"]),
  paidAt: z.iso.date(),
  note: optionalText(200),
});

export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the form";
}
