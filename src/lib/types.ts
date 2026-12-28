import type { VatMode } from "./money";

export type InvoiceStatus = "draft" | "sent" | "viewed" | "partial" | "paid" | "overdue" | "void";
import type { TemplateId } from "./templates";
export type { TemplateId };

export type Business = {
  id: string;
  owner_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  rc_number: string | null;
  tin: string | null;
  logo_url: string | null;
  brand_color: string;
  vat_registered: boolean;
  vat_mode: VatMode;
  bank_name: string | null;
  account_number: string | null;
  account_name: string | null;
  invoice_prefix: string;
  next_number: number;
  default_due_days: number;
  default_template: TemplateId;
  default_notes: string | null;
  reminders_enabled: boolean;
};

export type Client = {
  id: string;
  business_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  tin: string | null;
  created_at: string;
};

export type Item = {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  unit_price_kobo: number;
  vat_applicable: boolean;
};

export type Invoice = {
  id: string;
  business_id: string;
  client_id: string | null;
  public_id: string;
  number: string | null;
  status: InvoiceStatus;
  issue_date: string;
  due_date: string;
  currency: string;
  template: TemplateId;
  vat_mode: VatMode;
  subtotal_kobo: number;
  discount_kobo: number;
  vat_kobo: number;
  shipping_kobo: number;
  total_kobo: number;
  amount_paid_kobo: number;
  notes: string | null;
  sent_at: string | null;
  viewed_at: string | null;
  paid_at: string | null;
  created_at: string;
};

export type InvoiceItem = {
  id: string;
  invoice_id: string;
  position: number;
  description: string;
  quantity: number;
  unit_price_kobo: number;
  vat_rate: number;
  line_total_kobo: number;
  vat_kobo: number;
};

export type Payment = {
  id: string;
  invoice_id: string;
  amount_kobo: number;
  method: "paystack" | "transfer" | "cash" | "pos" | "other";
  provider_ref: string | null;
  note: string | null;
  paid_at: string;
  receipt_public_id: string;
};

export type InvoiceEvent = {
  id: number;
  invoice_id: string;
  type: "created" | "sent" | "viewed" | "reminded" | "paid" | "partial" | "voided" | "overdue";
  meta: Record<string, unknown>;
  created_at: string;
};

/** The shape every invoice renderer (web preview, customer page, PDF) consumes. */
export type InvoiceView = {
  number: string | null;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  currency: string;
  template: TemplateId;
  vatMode: VatMode;
  subtotalKobo: number;
  discountKobo: number;
  vatKobo: number;
  shippingKobo: number;
  totalKobo: number;
  amountPaidKobo: number;
  notes: string | null;
  business: {
    name: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    rcNumber: string | null;
    tin: string | null;
    logoUrl: string | null;
    brandColor: string;
    bankName: string | null;
    accountNumber: string | null;
    accountName: string | null;
  };
  client: { name: string; email: string | null; phone: string | null; address: string | null; tin: string | null } | null;
  items: { description: string; quantity: number; unitPriceKobo: number; vatRate: number; lineTotalKobo: number }[];
};

/** Raw JSON returned by the get_public_invoice() database function. */
export type PublicInvoicePayload = {
  invoice: {
    id: string;
    public_id: string;
    number: string | null;
    status: InvoiceStatus;
    issue_date: string;
    due_date: string;
    currency: string;
    template: TemplateId;
    vat_mode: VatMode;
    subtotal_kobo: number;
    discount_kobo: number;
    vat_kobo: number;
    shipping_kobo: number;
    total_kobo: number;
    amount_paid_kobo: number;
    notes: string | null;
    paid_at: string | null;
  };
  business: {
    name: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    rc_number: string | null;
    tin: string | null;
    logo_url: string | null;
    brand_color: string;
    bank_name: string | null;
    account_number: string | null;
    account_name: string | null;
  };
  client: { name: string; email: string | null; phone: string | null; address: string | null; tin: string | null } | null;
  items: { description: string; quantity: number; unit_price_kobo: number; vat_rate: number; line_total_kobo: number }[];
  payments: { amount_kobo: number; method: string; paid_at: string; receipt_public_id: string }[];
};

export function publicPayloadToView(p: PublicInvoicePayload): InvoiceView {
  return {
    number: p.invoice.number,
    status: p.invoice.status,
    issueDate: p.invoice.issue_date,
    dueDate: p.invoice.due_date,
    currency: p.invoice.currency,
    template: p.invoice.template,
    vatMode: p.invoice.vat_mode,
    subtotalKobo: Number(p.invoice.subtotal_kobo),
    discountKobo: Number(p.invoice.discount_kobo),
    vatKobo: Number(p.invoice.vat_kobo),
    shippingKobo: Number(p.invoice.shipping_kobo),
    totalKobo: Number(p.invoice.total_kobo),
    amountPaidKobo: Number(p.invoice.amount_paid_kobo),
    notes: p.invoice.notes,
    business: {
      name: p.business.name,
      email: p.business.email,
      phone: p.business.phone,
      address: p.business.address,
      rcNumber: p.business.rc_number,
      tin: p.business.tin,
      logoUrl: p.business.logo_url,
      brandColor: p.business.brand_color,
      bankName: p.business.bank_name,
      accountNumber: p.business.account_number,
      accountName: p.business.account_name,
    },
    client: p.client,
    items: p.items.map((i) => ({
      description: i.description,
      quantity: Number(i.quantity),
      unitPriceKobo: Number(i.unit_price_kobo),
      vatRate: Number(i.vat_rate),
      lineTotalKobo: Number(i.line_total_kobo),
    })),
  };
}

export function invoiceToView(inv: Invoice, items: InvoiceItem[], business: Business, client: Client | null): InvoiceView {
  return {
    number: inv.number,
    status: inv.status,
    issueDate: inv.issue_date,
    dueDate: inv.due_date,
    currency: inv.currency,
    template: inv.template,
    vatMode: inv.vat_mode,
    subtotalKobo: Number(inv.subtotal_kobo),
    discountKobo: Number(inv.discount_kobo),
    vatKobo: Number(inv.vat_kobo),
    shippingKobo: Number(inv.shipping_kobo),
    totalKobo: Number(inv.total_kobo),
    amountPaidKobo: Number(inv.amount_paid_kobo),
    notes: inv.notes,
    business: {
      name: business.name,
      email: business.email,
      phone: business.phone,
      address: business.address,
      rcNumber: business.rc_number,
      tin: business.tin,
      logoUrl: business.logo_url,
      brandColor: business.brand_color,
      bankName: business.bank_name,
      accountNumber: business.account_number,
      accountName: business.account_name,
    },
    client: client
      ? { name: client.name, email: client.email, phone: client.phone, address: client.address, tin: client.tin }
      : null,
    items: items
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((i) => ({
        description: i.description,
        quantity: Number(i.quantity),
        unitPriceKobo: Number(i.unit_price_kobo),
        vatRate: Number(i.vat_rate),
        lineTotalKobo: Number(i.line_total_kobo),
      })),
  };
}
