"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, CloudOff, Eye, Loader2, PencilLine, Plus, Send, Trash2 } from "lucide-react";
import { InvoicePaper } from "@/components/invoice/invoice-paper";
import { SendSheet } from "@/components/invoice/send-sheet";
import { VoidButton } from "@/components/invoice/detail-actions";
import { Button, Field, Input, Select, Textarea, cx } from "@/components/ui";
import { saveDraft } from "@/app/actions/invoices";
import { VAT_RATE, computeTotals, formatMoney, fromKobo, toKobo, type VatMode } from "@/lib/money";
import { addDaysISO, todayISO } from "@/lib/format";
import type { Business, Client, InvoiceView, Item, TemplateId } from "@/lib/types";
import type { DraftInput } from "@/lib/schemas";

type Line = { key: string; description: string; quantity: string; price: string; vat: boolean };

export type BuilderInitial = {
  id?: string;
  clientId: string | null;
  issueDate: string;
  dueDate: string;
  template: TemplateId;
  vatMode: VatMode;
  discountKobo: number;
  shippingKobo: number;
  notes: string;
  lines: { description: string; quantity: number; unitPriceKobo: number; vatRate: number }[];
};

type GuestDraft = {
  businessName: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  state: Omit<BuilderInitial, "id" | "clientId">;
};

const GUEST_KEY = "billam:guest-draft";
let keySeq = 0;
const newKey = () => `l${Date.now().toString(36)}${(keySeq++).toString(36)}`;
const emptyLine = (): Line => ({ key: newKey(), description: "", quantity: "1", price: "", vat: true });

export function InvoiceBuilder({
  business,
  clients,
  items,
  initial,
}: {
  /** null when a guest is trying the builder before signing up. */
  business: Business | null;
  clients: Client[];
  items: Item[];
  initial?: BuilderInitial;
}) {
  const guest = business === null;
  const router = useRouter();
  const search = useSearchParams();
  const ids = useId();

  const today = todayISO();
  const dueDays = business?.default_due_days ?? 14;

  const [invoiceId, setInvoiceId] = useState(initial?.id);
  const [businessName, setBusinessName] = useState("");
  const [clientName, setClientName] = useState(() => clients.find((c) => c.id === initial?.clientId)?.name ?? "");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [issueDate, setIssueDate] = useState(initial?.issueDate ?? today);
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? addDaysISO(today, dueDays));
  const [template, setTemplate] = useState<TemplateId>(initial?.template ?? business?.default_template ?? "clean");
  const [vatMode, setVatMode] = useState<VatMode>(initial?.vatMode ?? business?.vat_mode ?? "off");
  const [discount, setDiscount] = useState(initial?.discountKobo ? fromKobo(initial.discountKobo) : "");
  const [shipping, setShipping] = useState(initial?.shippingKobo ? fromKobo(initial.shippingKobo) : "");
  const [notes, setNotes] = useState(initial?.notes ?? business?.default_notes ?? "");
  const [lines, setLines] = useState<Line[]>(() =>
    initial?.lines.length
      ? initial.lines.map((l) => ({
          key: newKey(),
          description: l.description,
          quantity: String(l.quantity),
          price: fromKobo(l.unitPriceKobo),
          vat: l.vatRate > 0,
        }))
      : [emptyLine()],
  );
  const [extrasOpen, setExtrasOpen] = useState(Boolean(initial?.discountKobo || initial?.shippingKobo));
  const [mobileTab, setMobileTab] = useState<"edit" | "preview">("edit");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState("");
  const [sendOpen, setSendOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [welcome, setWelcome] = useState(false);
  const dirty = useRef(false);
  const sent = useRef(false);

  // A client created by an earlier save in this session, so later saves reuse it.
  const [createdClient, setCreatedClient] = useState<Client | null>(null);
  const existingClient = useMemo(() => {
    const all = createdClient ? [...clients, createdClient] : clients;
    return all.find((c) => c.name.trim().toLowerCase() === clientName.trim().toLowerCase()) ?? null;
  }, [clients, createdClient, clientName]);
  const isNewClient = clientName.trim().length > 0 && !existingClient;

  // Restore a draft written before sign-in (guest flow), once.
  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(GUEST_KEY);
    } catch {
      return;
    }
    if (!raw) return;
    if (!guest && search.get("restore") !== "1") return;
    try {
      const g = JSON.parse(raw) as GuestDraft;
      /* eslint-disable react-hooks/set-state-in-effect -- one-time hydration from localStorage */
      setBusinessName(g.businessName);
      setClientName(g.clientName);
      setClientEmail(g.clientEmail);
      setClientPhone(g.clientPhone);
      setIssueDate(g.state.issueDate);
      setDueDate(g.state.dueDate);
      setTemplate(g.state.template);
      setVatMode(g.state.vatMode);
      setDiscount(g.state.discountKobo ? fromKobo(g.state.discountKobo) : "");
      setShipping(g.state.shippingKobo ? fromKobo(g.state.shippingKobo) : "");
      setNotes(g.state.notes);
      if (g.state.lines.length) {
        setLines(g.state.lines.map((l) => ({ key: newKey(), description: l.description, quantity: String(l.quantity), price: fromKobo(l.unitPriceKobo), vat: l.vatRate > 0 })));
      }
      if (!guest) {
        dirty.current = true;
        localStorage.removeItem(GUEST_KEY);
      }
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      localStorage.removeItem(GUEST_KEY);
    }
  }, [guest, search]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the URL once on arrival
    if (search.get("welcome") === "1") setWelcome(true);
  }, [search]);

  const parsedLines = lines.map((l) => ({
    description: l.description.trim(),
    quantity: Math.max(0, Number(l.quantity) || 0),
    unitPriceKobo: toKobo(l.price),
    vatRate: l.vat ? VAT_RATE : 0,
  }));
  const totals = computeTotals({ lines: parsedLines, discountKobo: toKobo(discount), shippingKobo: toKobo(shipping), vatMode });

  // Autosaves never create clients (the name may be half-typed); explicit saves and sends do.
  const draftInput = useCallback(
    (withNewClient = true): DraftInput => ({
      id: invoiceId,
      clientId: existingClient?.id ?? null,
      newClient: isNewClient && withNewClient ? { name: clientName.trim(), email: clientEmail, phone: clientPhone } : null,
      issueDate,
      dueDate,
      currency: "NGN",
      template,
      vatMode,
      discountKobo: toKobo(discount),
      shippingKobo: toKobo(shipping),
      notes,
      lines: parsedLines.filter((l) => l.description || l.unitPriceKobo).map((l) => ({ ...l, quantity: l.quantity || 1 })),
    }),
    // parsedLines is derived from lines
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [invoiceId, existingClient, isNewClient, clientName, clientEmail, clientPhone, issueDate, dueDate, template, vatMode, discount, shipping, notes, lines],
  );

  const persistGuest = useCallback(() => {
    const d = draftInput();
    const g: GuestDraft = {
      businessName,
      clientName,
      clientEmail,
      clientPhone,
      state: {
        issueDate,
        dueDate,
        template,
        vatMode,
        discountKobo: Number(d.discountKobo ?? 0),
        shippingKobo: Number(d.shippingKobo ?? 0),
        notes,
        lines: d.lines.map((l) => ({ description: l.description, quantity: Number(l.quantity), unitPriceKobo: Number(l.unitPriceKobo), vatRate: Number(l.vatRate) })),
      },
    };
    try {
      localStorage.setItem(GUEST_KEY, JSON.stringify(g));
    } catch {
      // Storage full or blocked: the draft simply won't survive a reload.
    }
  }, [draftInput, businessName, clientName, clientEmail, clientPhone, issueDate, dueDate, template, vatMode, notes]);

  const save = useCallback(async (auto = false): Promise<{ id: string } | { error: string }> => {
    if (guest) {
      persistGuest();
      return { error: "guest" };
    }
    setSaveState("saving");
    const res = await saveDraft(draftInput(!auto));
    if (!res.ok) {
      setSaveState("error");
      setSaveError(res.error);
      return { error: res.error };
    }
    dirty.current = false;
    setSaveState("saved");
    if (!auto && isNewClient && res.clientId) {
      setCreatedClient({
        id: res.clientId,
        business_id: business!.id,
        name: clientName.trim(),
        email: clientEmail.trim() || null,
        phone: clientPhone.trim() || null,
        address: null,
        tin: null,
        created_at: new Date().toISOString(),
      });
    }
    setSaveError("");
    if (!invoiceId) {
      setInvoiceId(res.id);
      window.history.replaceState(null, "", `/invoices/${res.id}/edit`);
    }
    return { id: res.id };
  }, [guest, persistGuest, draftInput, invoiceId, isNewClient, business, clientName, clientEmail, clientPhone]);

  // Autosave: guests to this device, signed-in users to their account (only once there's something worth saving).
  useEffect(() => {
    if (sent.current) return;
    const hasContent = parsedLines.some((l) => l.description || l.unitPriceKobo) || clientName.trim();
    if (!hasContent) return;
    dirty.current = true;
    const t = setTimeout(() => {
      if (guest) persistGuest();
      else if (dirty.current) void save(true);
    }, guest ? 400 : 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, clientName, clientEmail, clientPhone, issueDate, dueDate, template, vatMode, discount, shipping, notes, businessName]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (!guest && dirty.current && !sent.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [guest]);

  function validateForSend(): string | null {
    const real = parsedLines.filter((l) => l.description || l.unitPriceKobo);
    if (!clientName.trim()) return "Add who this invoice is for";
    if (real.length === 0) return "Add at least one item";
    if (real.some((l) => !l.description)) return "Every item needs a description";
    if (totals.totalKobo <= 0) return "The invoice total must be more than ₦0";
    if (dueDate < issueDate) return "The due date can't be before the issue date";
    return null;
  }

  function onSendClick() {
    const problem = validateForSend();
    if (problem) {
      setFormError(problem);
      setMobileTab("edit");
      return;
    }
    setFormError("");
    if (guest) {
      persistGuest();
      router.push(`/login?next=${encodeURIComponent("/invoices/new?restore=1")}`);
      return;
    }
    setSendOpen(true);
  }

  function updateLine(key: string, patch: Partial<Line>) {
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function onDescription(key: string, value: string) {
    const match = items.find((i) => i.name.toLowerCase() === value.trim().toLowerCase());
    updateLine(key, match ? { description: match.name, price: fromKobo(match.unit_price_kobo), vat: match.vat_applicable } : { description: value });
  }

  const preview: InvoiceView = {
    number: null,
    status: "draft",
    issueDate,
    dueDate,
    currency: "NGN",
    template,
    vatMode,
    subtotalKobo: totals.subtotalKobo,
    discountKobo: totals.discountKobo,
    vatKobo: totals.vatKobo,
    shippingKobo: totals.shippingKobo,
    totalKobo: totals.totalKobo,
    amountPaidKobo: 0,
    notes: notes.trim() || null,
    business: business
      ? {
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
        }
      : {
          name: businessName.trim() || "Your business",
          email: null,
          phone: null,
          address: null,
          rcNumber: null,
          tin: null,
          logoUrl: null,
          brandColor: "#4F46E5",
          bankName: null,
          accountNumber: null,
          accountName: null,
        },
    client: clientName.trim()
      ? existingClient
        ? { name: existingClient.name, email: existingClient.email, phone: existingClient.phone, address: existingClient.address, tin: existingClient.tin }
        : { name: clientName.trim(), email: clientEmail || null, phone: clientPhone || null, address: null, tin: null }
      : null,
    items: parsedLines
      .map((l, i) => ({ ...l, lineTotalKobo: totals.lines[i]!.lineTotalKobo }))
      .filter((l) => l.description || l.unitPriceKobo),
  };

  const totalLabel = formatMoney(totals.totalKobo);

  return (
    <div className="pb-28 lg:pb-0">
      {welcome && (
        <div className="animate-rise mb-5 flex items-center gap-3 rounded-lg bg-success-soft px-4 py-3 text-success" role="status">
          <Check className="size-5 shrink-0" aria-hidden />
          <p className="text-sm font-medium">You&apos;re all set. Let&apos;s make your first invoice.</p>
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold md:text-[32px]">{initial?.id ? "Edit draft" : "New invoice"}</h1>
          <SaveIndicator guest={guest} state={saveState} error={saveError} />
        </div>
        <div className="flex items-center gap-2">
          {invoiceId && !guest && <VoidButton invoiceId={invoiceId} isDraft />}
        </div>
        <div className="hidden items-center gap-2 lg:flex">
          {!guest && (
            <Button variant="secondary" onClick={() => void save()} disabled={saveState === "saving"}>
              Save draft
            </Button>
          )}
          <Button onClick={onSendClick}>
            <Send className="size-4" aria-hidden /> {guest ? "Sign up and send" : "Review and send"}
          </Button>
        </div>
      </div>

      {/* Mobile: switch between the form and the preview */}
      <div
        className={cx("sticky z-10 -mx-4 mb-4 border-b border-border bg-bg/90 px-4 py-2 backdrop-blur lg:hidden", guest ? "top-0" : "top-14")}
        role="tablist"
        aria-label="Builder view"
      >
        <div className="grid grid-cols-2 rounded-md bg-surface-2 p-1">
          {(["edit", "preview"] as const).map((tab) => (
            <button
              key={tab}
              role="tab"
              aria-selected={mobileTab === tab}
              onClick={() => setMobileTab(tab)}
              className={cx(
                "flex min-h-10 items-center justify-center gap-2 rounded-[7px] text-sm font-semibold transition-colors",
                mobileTab === tab ? "bg-surface text-ink shadow-sm" : "text-muted",
              )}
            >
              {tab === "edit" ? <PencilLine className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              {tab === "edit" ? "Edit" : "Preview"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <form
          className={cx("flex flex-col gap-6", mobileTab !== "edit" && "hidden lg:flex")}
          onSubmit={(e) => {
            e.preventDefault();
            onSendClick();
          }}
          noValidate
        >
          {guest && (
            <Section title="From">
              <Field label="Your business name" htmlFor={`${ids}-biz`} hint="You'll add your logo and bank details after signing up">
                <Input id={`${ids}-biz`} value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Adaeze Events" autoComplete="organization" />
              </Field>
            </Section>
          )}

          <Section title="Bill to">
            <Field label="Client" htmlFor={`${ids}-client`} hint={existingClient ? "Saved client" : clients.length ? "Pick a saved client or type a new name" : undefined}>
              <Input
                id={`${ids}-client`}
                list={`${ids}-clients`}
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Chioma Okafor"
                autoComplete="off"
              />
              <datalist id={`${ids}-clients`}>
                {clients.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </Field>
            {isNewClient && (
              <div className="animate-rise grid gap-4 sm:grid-cols-2">
                <Field label="Client email" htmlFor={`${ids}-cemail`} optional hint="To email the invoice and reminders">
                  <Input id={`${ids}-cemail`} type="email" inputMode="email" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} placeholder="chioma@example.com" />
                </Field>
                <Field label="Client WhatsApp number" htmlFor={`${ids}-cphone`} optional>
                  <Input id={`${ids}-cphone`} type="tel" inputMode="tel" value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} placeholder="0803 123 4567" />
                </Field>
              </div>
            )}
          </Section>

          <Section title="Items">
            <datalist id={`${ids}-items`}>
              {items.map((i) => (
                <option key={i.id} value={i.name}>
                  {formatMoney(i.unit_price_kobo)}
                </option>
              ))}
            </datalist>
            <ul className="flex flex-col gap-3">
              {lines.map((l, i) => {
                const lineTotal = totals.lines[i]?.lineTotalKobo ?? 0;
                return (
                  <li key={l.key} className="rounded-lg border border-border bg-surface p-3.5 shadow-sm">
                    <div className="flex items-start gap-2">
                      <div className="flex-1">
                        <label htmlFor={`${ids}-d-${l.key}`} className="sr-only">
                          Item {i + 1} description
                        </label>
                        <Input
                          id={`${ids}-d-${l.key}`}
                          list={`${ids}-items`}
                          value={l.description}
                          onChange={(e) => onDescription(l.key, e.target.value)}
                          placeholder={i === 0 ? "What are you billing for?" : "Description"}
                          autoComplete="off"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : [emptyLine()]))}
                        className="grid size-12 shrink-0 place-items-center rounded-md text-subtle hover:bg-danger-soft hover:text-danger"
                        aria-label={`Remove item ${i + 1}`}
                      >
                        <Trash2 className="size-5" aria-hidden />
                      </button>
                    </div>
                    <div className="mt-2.5 grid grid-cols-[5.5rem_1fr] gap-2 sm:grid-cols-[5.5rem_1fr_auto]">
                      <div>
                        <label htmlFor={`${ids}-q-${l.key}`} className="mb-1 block text-xs font-medium text-muted">
                          Qty
                        </label>
                        <Input id={`${ids}-q-${l.key}`} inputMode="decimal" value={l.quantity} onChange={(e) => updateLine(l.key, { quantity: e.target.value.replace(/[^0-9.]/g, "") })} className="tabular" />
                      </div>
                      <div>
                        <label htmlFor={`${ids}-p-${l.key}`} className="mb-1 block text-xs font-medium text-muted">
                          Price (₦)
                        </label>
                        <Input id={`${ids}-p-${l.key}`} inputMode="decimal" value={l.price} onChange={(e) => updateLine(l.key, { price: e.target.value.replace(/[^0-9.,]/g, "") })} placeholder="0.00" className="tabular" />
                      </div>
                      <div className="col-span-2 flex items-end justify-between gap-3 sm:col-span-1 sm:flex-col sm:items-end sm:justify-end">
                        {vatMode !== "off" && (
                          <label className="flex min-h-8 cursor-pointer items-center gap-1.5 text-xs text-muted">
                            <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={l.vat} onChange={(e) => updateLine(l.key, { vat: e.target.checked })} />
                            VAT
                          </label>
                        )}
                        <p className="tabular ml-auto pb-3 text-right font-semibold sm:ml-0">{formatMoney(lineTotal)}</p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <Button type="button" variant="secondary" onClick={() => setLines((ls) => [...ls, emptyLine()])} className="w-full border-dashed">
              <Plus className="size-5" aria-hidden /> Add item
            </Button>
          </Section>

          <Section title="Details">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Issue date" htmlFor={`${ids}-issue`}>
                <Input id={`${ids}-issue`} type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
              </Field>
              <Field label="Due date" htmlFor={`${ids}-due`} error={dueDate < issueDate ? "Must be on or after the issue date" : undefined}>
                <Input id={`${ids}-due`} type="date" value={dueDate} min={issueDate} onChange={(e) => setDueDate(e.target.value)} aria-invalid={dueDate < issueDate} />
              </Field>
            </div>
            <div className="flex flex-wrap gap-2" aria-label="Due date presets">
              {[0, 7, 14, 30].map((d) => {
                const value = addDaysISO(issueDate, d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDueDate(value)}
                    aria-pressed={dueDate === value}
                    className="min-h-9 rounded-full border border-border px-3.5 text-sm font-medium text-muted transition-colors hover:bg-surface-2 aria-pressed:border-primary aria-pressed:bg-primary-soft aria-pressed:text-primary"
                  >
                    {d === 0 ? "On receipt" : `${d} days`}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="VAT" htmlFor={`${ids}-vat`}>
                <Select id={`${ids}-vat`} value={vatMode} onChange={(e) => setVatMode(e.target.value as VatMode)}>
                  <option value="off">No VAT</option>
                  <option value="exclusive">7.5% added on top</option>
                  <option value="inclusive">7.5% included in prices</option>
                </Select>
              </Field>
              <Field label="Template" htmlFor={`${ids}-tpl`}>
                <Select id={`${ids}-tpl`} value={template} onChange={(e) => setTemplate(e.target.value as TemplateId)}>
                  <option value="clean">Clean</option>
                  <option value="bold">Bold</option>
                  <option value="classic">Classic</option>
                </Select>
              </Field>
            </div>

            {extrasOpen ? (
              <div className="animate-rise grid grid-cols-2 gap-4">
                <Field label="Discount (₦)" htmlFor={`${ids}-disc`} optional>
                  <Input id={`${ids}-disc`} inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value.replace(/[^0-9.,]/g, ""))} placeholder="0" className="tabular" />
                </Field>
                <Field label="Delivery (₦)" htmlFor={`${ids}-ship`} optional>
                  <Input id={`${ids}-ship`} inputMode="decimal" value={shipping} onChange={(e) => setShipping(e.target.value.replace(/[^0-9.,]/g, ""))} placeholder="0" className="tabular" />
                </Field>
              </div>
            ) : (
              <button type="button" onClick={() => setExtrasOpen(true)} className="self-start text-sm font-semibold text-primary hover:underline">
                + Add discount or delivery fee
              </button>
            )}

            <Field label="Notes" htmlFor={`${ids}-notes`} optional hint="Payment terms, a thank-you, anything the client should know">
              <Textarea id={`${ids}-notes`} value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
            </Field>
          </Section>

          <div className="rounded-lg border border-border bg-surface p-4">
            <dl className="tabular space-y-1.5 text-sm">
              <div className="flex justify-between text-muted">
                <dt>Subtotal</dt>
                <dd>{formatMoney(totals.subtotalKobo)}</dd>
              </div>
              {totals.discountKobo > 0 && (
                <div className="flex justify-between text-muted">
                  <dt>Discount</dt>
                  <dd>−{formatMoney(totals.discountKobo)}</dd>
                </div>
              )}
              {vatMode !== "off" && (
                <div className="flex justify-between text-muted">
                  <dt>VAT 7.5%{vatMode === "inclusive" ? " (included)" : ""}</dt>
                  <dd>{formatMoney(totals.vatKobo)}</dd>
                </div>
              )}
              {totals.shippingKobo > 0 && (
                <div className="flex justify-between text-muted">
                  <dt>Delivery</dt>
                  <dd>{formatMoney(totals.shippingKobo)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
                <dt>Total</dt>
                <dd>{totalLabel}</dd>
              </div>
            </dl>
          </div>

          {formError && (
            <p className="rounded-md bg-danger-soft px-3 py-2 text-sm font-medium text-danger" role="alert">
              {formError}
            </p>
          )}
        </form>

        <div className={cx("lg:sticky lg:top-6", mobileTab !== "preview" && "hidden lg:block")}>
          <p className="mb-2 hidden text-sm font-medium text-subtle lg:block">Live preview</p>
          <InvoicePaper invoice={preview} />
        </div>
      </div>

      {/* Mobile action bar in the thumb zone */}
      <div
        className={cx(
          "fixed inset-x-0 z-20 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur lg:hidden",
          guest ? "bottom-0 pb-[calc(12px+env(safe-area-inset-bottom))]" : "bottom-[calc(64px+env(safe-area-inset-bottom))]",
        )}
      >
        <div className="mx-auto flex max-w-md items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">Total</p>
            <p className="tabular truncate text-lg font-bold">{totalLabel}</p>
          </div>
          <Button onClick={onSendClick} className="flex-1">
            <Send className="size-4" aria-hidden /> {guest ? "Sign up to send" : "Send"}
          </Button>
        </div>
      </div>

      {!guest && business && (
        <SendSheet
          open={sendOpen}
          onClose={() => {
            setSendOpen(false);
            if (sent.current && invoiceId) router.push(`/invoices/${invoiceId}`);
          }}
          prepare={() => save(false)}
          onSent={(id) => {
            sent.current = true;
            setInvoiceId(id);
          }}
          clientEmail={existingClient?.email ?? (clientEmail.trim() || null)}
          clientName={clientName.trim() || null}
          totalLabel={totalLabel}
          businessName={business.name}
        />
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-3 text-sm font-semibold tracking-wide text-subtle uppercase">{title}</legend>
      {children}
    </fieldset>
  );
}

function SaveIndicator({ guest, state, error }: { guest: boolean; state: string; error: string }) {
  if (guest) return <p className="mt-1 text-sm text-subtle">Saved on this device. Sign up when you&apos;re ready to send.</p>;
  if (state === "saving")
    return (
      <p className="mt-1 flex items-center gap-1.5 text-sm text-subtle" aria-live="polite">
        <Loader2 className="size-3.5 animate-spin" aria-hidden /> Saving…
      </p>
    );
  if (state === "saved")
    return (
      <p className="mt-1 flex items-center gap-1.5 text-sm text-subtle" aria-live="polite">
        <Check className="size-3.5 text-success" aria-hidden /> Draft saved
      </p>
    );
  if (state === "error")
    return (
      <p className="mt-1 flex items-center gap-1.5 text-sm text-danger" aria-live="polite">
        <CloudOff className="size-3.5" aria-hidden /> {error || "Couldn't save. We'll retry when you edit."}
      </p>
    );
  return <p className="mt-1 text-sm text-subtle">Changes save automatically</p>;
}
