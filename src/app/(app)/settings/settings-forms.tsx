"use client";

import { useActionState, useState } from "react";
import { Check, ImagePlus, Loader2 } from "lucide-react";
import { deleteAccount, updateBusiness, type ActionState } from "@/app/actions/business";
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { BRAND_PRESETS, dominantColor } from "@/lib/color";
import type { Business } from "@/lib/types";

function Section({ id, title, description, children }: { id: string; title: string; description: string; children: React.ReactNode }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateBusiness, {});
  return (
    <Card id={id} className="scroll-mt-24 p-5 sm:p-6">
      <form action={action} className="flex flex-col gap-5">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-sm text-muted">{description}</p>
        </div>
        {children}
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Save
          </Button>
          {state.ok && !pending && (
            <p className="animate-rise flex items-center gap-1 text-sm font-medium text-success" role="status">
              <Check className="size-4" aria-hidden /> Saved
            </p>
          )}
          {state.error && (
            <p className="text-sm text-danger" role="alert">
              {state.error}
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}

export function SettingsForms({ business }: { business: Business }) {
  const [color, setColor] = useState(business.brand_color);
  const [logo, setLogo] = useState<string | null>(business.logo_url);
  const [vatRegistered, setVatRegistered] = useState(business.vat_registered);

  return (
    <div className="flex flex-col gap-6">
      <Section id="business" title="Business" description="Shown at the top of every invoice.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Business name" htmlFor="s-name">
            <Input id="s-name" name="name" defaultValue={business.name} required autoComplete="organization" />
          </Field>
          <Field label="Email" htmlFor="s-email" optional hint="Clients' replies go here">
            <Input id="s-email" name="email" type="email" defaultValue={business.email ?? ""} />
          </Field>
          <Field label="Phone" htmlFor="s-phone" optional>
            <Input id="s-phone" name="phone" type="tel" defaultValue={business.phone ?? ""} />
          </Field>
          <Field label="RC number" htmlFor="s-rc" optional hint="CAC registration">
            <Input id="s-rc" name="rc_number" defaultValue={business.rc_number ?? ""} />
          </Field>
          <Field label="TIN" htmlFor="s-tin" optional hint="Needed for VAT and e-invoicing">
            <Input id="s-tin" name="tin" defaultValue={business.tin ?? ""} />
          </Field>
        </div>
        <Field label="Address" htmlFor="s-address" optional>
          <Textarea id="s-address" name="address" rows={2} defaultValue={business.address ?? ""} />
        </Field>
      </Section>

      <Section id="branding" title="Branding" description="Your logo and colour on invoices, emails and link previews.">
        <input type="hidden" name="brand_color" value={color} />
        <div className="flex flex-wrap items-center gap-4">
          <label htmlFor="s-logo" className="flex cursor-pointer items-center gap-4 rounded-lg border border-dashed border-border p-3 pr-5 hover:border-primary">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="Current logo" className="size-14 rounded-md object-contain" />
            ) : (
              <span className="grid size-14 place-items-center rounded-md bg-surface-2 text-subtle">
                <ImagePlus className="size-6" aria-hidden />
              </span>
            )}
            <span className="font-semibold text-primary">{logo ? "Change logo" : "Upload logo"}</span>
          </label>
          <input
            id="s-logo"
            name="logo"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setLogo(URL.createObjectURL(f));
              const c = await dominantColor(f);
              if (c) setColor(c);
            }}
          />
          {business.logo_url && (
            <label className="flex min-h-10 items-center gap-2 text-sm text-muted">
              <input type="checkbox" name="remove_logo" className="size-4" /> Remove logo
            </label>
          )}
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Brand colour</legend>
          <div className="flex flex-wrap items-center gap-2.5">
            {BRAND_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Use colour ${c}`}
                aria-pressed={color.toUpperCase() === c}
                onClick={() => setColor(c)}
                className="grid size-11 place-items-center rounded-full ring-offset-2 ring-offset-surface aria-pressed:ring-2 aria-pressed:ring-ink"
                style={{ background: c }}
              >
                {color.toUpperCase() === c && <Check className="size-5 text-white" aria-hidden />}
              </button>
            ))}
            <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border px-3 text-sm">
              <span className="size-5 rounded-full" style={{ background: color }} aria-hidden />
              <span className="font-mono">{color.toUpperCase()}</span>
              <input type="color" value={color} onChange={(e) => setColor(e.target.value.toUpperCase())} className="sr-only" aria-label="Custom colour" />
            </label>
          </div>
        </fieldset>
        <Field label="Default template" htmlFor="s-tpl">
          <Select id="s-tpl" name="default_template" defaultValue={business.default_template} className="sm:max-w-xs">
            <option value="clean">Clean</option>
            <option value="bold">Bold</option>
            <option value="classic">Classic</option>
          </Select>
        </Field>
      </Section>

      <Section id="payments" title="Getting paid" description="Bank details appear on invoices for customers who prefer to transfer.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Bank" htmlFor="s-bank" optional>
            <Input id="s-bank" name="bank_name" defaultValue={business.bank_name ?? ""} placeholder="GTBank" />
          </Field>
          <Field label="Account number" htmlFor="s-acct" optional>
            <Input id="s-acct" name="account_number" inputMode="numeric" maxLength={10} defaultValue={business.account_number ?? ""} />
          </Field>
          <Field label="Account name" htmlFor="s-acctname" optional>
            <Input id="s-acctname" name="account_name" defaultValue={business.account_name ?? ""} />
          </Field>
        </div>
      </Section>

      <Section id="invoicing" title="Invoicing" description="Defaults for new invoices.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Number prefix" htmlFor="s-prefix" hint={`Next invoice: ${business.invoice_prefix}-${String(business.next_number).padStart(4, "0")}`}>
            <Input id="s-prefix" name="invoice_prefix" defaultValue={business.invoice_prefix} maxLength={8} className="uppercase" />
          </Field>
          <Field label="Payment due after" htmlFor="s-due">
            <Select id="s-due" name="default_due_days" defaultValue={String(business.default_due_days)}>
              {[0, 7, 14, 30, 60].map((d) => (
                <option key={d} value={d}>
                  {d === 0 ? "On receipt" : `${d} days`}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <input type="hidden" name="vat_registered_present" value="1" />
        <label className="flex min-h-11 cursor-pointer items-start gap-3">
          <input type="checkbox" name="vat_registered" checked={vatRegistered} onChange={(e) => setVatRegistered(e.target.checked)} className="mt-1 size-5 accent-[var(--primary)]" />
          <span>
            <span className="font-medium">I&apos;m registered for VAT</span>
            <span className="block text-sm text-muted">Businesses with ₦100m turnover or less are usually exempt. Check with your tax adviser.</span>
          </span>
        </label>
        <Field label="Default VAT" htmlFor="s-vat">
          <Select id="s-vat" name="vat_mode" defaultValue={business.vat_mode} className="sm:max-w-xs">
            <option value="off">No VAT</option>
            <option value="exclusive">7.5% added on top</option>
            <option value="inclusive">7.5% included in prices</option>
          </Select>
        </Field>
        <Field label="Default notes" htmlFor="s-notes" optional hint="Added to every new invoice">
          <Textarea id="s-notes" name="default_notes" rows={2} defaultValue={business.default_notes ?? ""} placeholder="Thank you for your business!" />
        </Field>
      </Section>

      <Section id="reminders" title="Reminders" description="Polite emails the day before the due date, on the day, then 3 and 7 days after. They stop as soon as the invoice is paid.">
        <input type="hidden" name="reminders_enabled_present" value="1" />
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" name="reminders_enabled" defaultChecked={business.reminders_enabled} className="size-5 accent-[var(--primary)]" />
          <span className="font-medium">Send automatic reminders for new invoices</span>
        </label>
      </Section>
    </div>
  );
}

export function DeleteAccount() {
  const [state, action, pending] = useActionState<ActionState, FormData>(deleteAccount, {});
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button type="button" variant="danger" onClick={() => setOpen(true)}>
        Delete account
      </Button>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-3 rounded-md border border-danger/40 bg-danger-soft/40 p-4">
      <p className="text-sm">
        This permanently deletes your business, clients, invoices and payment records. Customers&apos; invoice links will stop working.{" "}
        <span className="font-semibold">This can&apos;t be undone.</span> Export your data first if you need it.
      </p>
      <Field label='Type "DELETE" to confirm' htmlFor="confirm" error={state.error}>
        <Input id="confirm" name="confirm" autoComplete="off" className="sm:max-w-xs" />
      </Field>
      <div className="flex gap-2">
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending} className="bg-danger text-white hover:bg-danger/90">
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Delete everything
        </Button>
      </div>
    </form>
  );
}
