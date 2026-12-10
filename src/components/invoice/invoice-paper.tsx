import clsx from "clsx";
import type { CSSProperties } from "react";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/format";
import type { InvoiceView } from "@/lib/types";

/**
 * The invoice as a document. Paper is always white whatever the app theme,
 * so it prints and screenshots the same everywhere. The business's brand
 * colour drives the accents through the --brand variable.
 */
export function InvoicePaper({ invoice, className }: { invoice: InvoiceView; className?: string }) {
  const t = invoice.template;
  const style = { "--brand": invoice.business.brandColor } as CSSProperties;
  const money = (k: number) => formatMoney(k, invoice.currency);
  const balance = Math.max(0, invoice.totalKobo - invoice.amountPaidKobo);
  const serif = t === "classic" ? "font-[Georgia,'Times_New_Roman',serif]" : "";

  return (
    <article
      style={style}
      className={clsx(
        "relative w-full overflow-hidden rounded-lg bg-white text-[13px] leading-relaxed text-slate-800 shadow-lg ring-1 ring-slate-900/5 sm:text-sm",
        className,
      )}
      aria-label={`Invoice ${invoice.number ?? "draft"} from ${invoice.business.name}`}
    >
      {invoice.status === "paid" && <PaidStamp />}

      {t === "bold" ? (
        <header className="bg-[var(--brand)] px-6 pt-7 pb-8 text-white sm:px-10">
          <div className="flex items-start justify-between gap-4">
            <BusinessMark invoice={invoice} inverted />
            <div className="text-right">
              <p className="text-xs font-semibold tracking-[0.2em] uppercase opacity-80">Invoice</p>
              <p className="font-mono text-sm">{invoice.number ?? "Draft"}</p>
            </div>
          </div>
          <div className="mt-8">
            <p className="text-xs font-medium tracking-wider uppercase opacity-80">Amount due</p>
            <p className="tabular mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{money(balance)}</p>
            <p className="mt-1 text-sm opacity-90">Due {formatDate(invoice.dueDate)}</p>
          </div>
        </header>
      ) : (
        <header className={clsx("px-6 pt-8 sm:px-10", t === "clean" && "border-t-4 border-[var(--brand)]")}>
          <div className={clsx("flex items-start justify-between gap-4", t === "classic" && "flex-col items-center text-center")}>
            <BusinessMark invoice={invoice} centered={t === "classic"} />
            <div className={clsx(t === "classic" ? "mt-2" : "text-right")}>
              <p className={clsx("font-bold tracking-[0.2em] text-[var(--brand)] uppercase", serif, t === "classic" ? "text-xl" : "text-xs")}>
                Invoice
              </p>
              <p className="font-mono text-sm text-slate-600">{invoice.number ?? "Draft"}</p>
            </div>
          </div>
          {t === "classic" && <hr className="mt-6 border-slate-300" />}
        </header>
      )}

      <div className="px-6 pb-8 sm:px-10">
        <section className="mt-7 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div className="col-span-2 sm:col-span-1">
            <Label serif={serif}>Billed to</Label>
            {invoice.client ? (
              <>
                <p className="font-semibold text-slate-900">{invoice.client.name}</p>
                {invoice.client.address && <p className="whitespace-pre-line text-slate-600">{invoice.client.address}</p>}
                {invoice.client.email && <p className="text-slate-600">{invoice.client.email}</p>}
                {invoice.client.phone && <p className="text-slate-600">{invoice.client.phone}</p>}
                {invoice.client.tin && <p className="text-slate-600">TIN {invoice.client.tin}</p>}
              </>
            ) : (
              <p className="text-slate-400">No client yet</p>
            )}
          </div>
          <div>
            <Label serif={serif}>Issued</Label>
            <p className="text-slate-900">{formatDate(invoice.issueDate)}</p>
          </div>
          <div>
            <Label serif={serif}>Due</Label>
            <p className="text-slate-900">{formatDate(invoice.dueDate)}</p>
          </div>
        </section>

        <table className={clsx("mt-8 w-full border-collapse", t === "classic" && "border border-slate-300")}>
          <thead>
            <tr
              className={clsx(
                "text-left text-[11px] font-semibold tracking-wider text-slate-500 uppercase",
                t === "classic" ? "bg-slate-50" : "border-b border-slate-200",
              )}
            >
              <th className={clsx("py-2.5 pr-2 font-semibold", t === "classic" && "border border-slate-300 px-3")}>Description</th>
              <th className={clsx("w-12 py-2.5 text-right font-semibold", t === "classic" && "border border-slate-300 px-3")}>Qty</th>
              <th className={clsx("hidden py-2.5 pl-2 text-right font-semibold sm:table-cell", t === "classic" && "border border-slate-300 px-3")}>
                Price
              </th>
              <th className={clsx("py-2.5 pl-2 text-right font-semibold", t === "classic" && "border border-slate-300 px-3")}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.length === 0 && (
              <tr>
                <td colSpan={4} className="py-6 text-center text-slate-400">
                  Line items will appear here
                </td>
              </tr>
            )}
            {invoice.items.map((it, i) => (
              <tr key={i} className={clsx("align-top", t !== "classic" && "border-b border-slate-100")}>
                <td className={clsx("py-3 pr-2 text-slate-900", t === "classic" && "border border-slate-300 px-3")}>
                  {it.description || <span className="text-slate-400">Untitled item</span>}
                  <span className="tabular block text-xs text-slate-500 sm:hidden">
                    {it.quantity} × {money(it.unitPriceKobo)}
                  </span>
                </td>
                <td className={clsx("tabular py-3 text-right", t === "classic" && "border border-slate-300 px-3")}>{it.quantity}</td>
                <td className={clsx("tabular hidden py-3 pl-2 text-right sm:table-cell", t === "classic" && "border border-slate-300 px-3")}>
                  {money(it.unitPriceKobo)}
                </td>
                <td className={clsx("tabular py-3 pl-2 text-right font-medium text-slate-900", t === "classic" && "border border-slate-300 px-3")}>
                  {money(it.lineTotalKobo)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <section className="mt-6 flex justify-end">
          <dl className="tabular w-full max-w-72 space-y-1.5">
            <Row label="Subtotal" value={money(invoice.subtotalKobo)} />
            {invoice.discountKobo > 0 && <Row label="Discount" value={`−${money(invoice.discountKobo)}`} />}
            {invoice.vatMode !== "off" && (
              <Row label={invoice.vatMode === "inclusive" ? "VAT 7.5% (included)" : "VAT 7.5%"} value={money(invoice.vatKobo)} />
            )}
            {invoice.shippingKobo > 0 && <Row label="Delivery" value={money(invoice.shippingKobo)} />}
            <div className={clsx("mt-2 flex items-baseline justify-between border-t pt-3", t === "classic" ? "border-slate-400" : "border-slate-200")}>
              <dt className={clsx("font-semibold text-slate-900", serif)}>Total</dt>
              <dd className="text-lg font-bold text-slate-900">{money(invoice.totalKobo)}</dd>
            </div>
            {invoice.amountPaidKobo > 0 && (
              <>
                <Row label="Paid" value={`−${money(invoice.amountPaidKobo)}`} />
                <div className="flex items-baseline justify-between rounded-md bg-[color-mix(in_srgb,var(--brand)_10%,white)] px-3 py-2">
                  <dt className="font-semibold text-slate-900">Balance due</dt>
                  <dd className="font-bold text-slate-900">{money(balance)}</dd>
                </div>
              </>
            )}
          </dl>
        </section>

        {(invoice.business.accountNumber || invoice.notes) && (
          <section className="mt-8 grid gap-6 border-t border-slate-200 pt-6 sm:grid-cols-2">
            {invoice.business.accountNumber && (
              <div>
                <Label serif={serif}>Pay by bank transfer</Label>
                <p className="text-slate-900">{invoice.business.bankName}</p>
                <p className="font-mono text-base font-semibold tracking-wide text-slate-900">{invoice.business.accountNumber}</p>
                <p className="text-slate-600">{invoice.business.accountName}</p>
              </div>
            )}
            {invoice.notes && (
              <div>
                <Label serif={serif}>Notes</Label>
                <p className="whitespace-pre-line text-slate-600">{invoice.notes}</p>
              </div>
            )}
          </section>
        )}

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            {[invoice.business.rcNumber && `RC ${invoice.business.rcNumber}`, invoice.business.tin && `TIN ${invoice.business.tin}`]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <span>Made with Billam</span>
        </footer>
      </div>
    </article>
  );
}

function BusinessMark({ invoice, inverted, centered }: { invoice: InvoiceView; inverted?: boolean; centered?: boolean }) {
  const b = invoice.business;
  return (
    <div className={clsx("flex min-w-0 items-center gap-3", centered && "flex-col")}>
      {b.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- logos come from user storage at unknown sizes
        <img src={b.logoUrl} alt="" className={clsx("size-12 shrink-0 rounded-md object-contain", inverted && "bg-white p-1")} />
      ) : (
        <span
          aria-hidden
          className={clsx(
            "grid size-12 shrink-0 place-items-center rounded-md text-lg font-bold",
            inverted ? "bg-white/20 text-white" : "bg-[var(--brand)] text-white",
          )}
        >
          {initials(b.name)}
        </span>
      )}
      <div className={clsx("min-w-0", centered && "text-center")}>
        <p className={clsx("truncate text-base font-bold", inverted ? "text-white" : "text-slate-900")}>{b.name}</p>
        <p className={clsx("text-xs", inverted ? "text-white/80" : "text-slate-500")}>
          {[b.phone, b.email].filter(Boolean).join(" · ")}
        </p>
        {b.address && <p className={clsx("text-xs whitespace-pre-line", inverted ? "text-white/80" : "text-slate-500")}>{b.address}</p>}
      </div>
    </div>
  );
}

function Label({ children, serif }: { children: React.ReactNode; serif?: string }) {
  return <p className={clsx("mb-1 text-[11px] font-semibold tracking-wider text-slate-500 uppercase", serif)}>{children}</p>;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-slate-600">
      <dt>{label}</dt>
      <dd className="text-slate-900">{value}</dd>
    </div>
  );
}

function PaidStamp() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute top-24 right-6 rotate-[-12deg] rounded-md border-[3px] border-green-600 px-3 py-1 text-xl font-black tracking-widest text-green-600 opacity-80 sm:right-12"
    >
      PAID
    </div>
  );
}

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "B"
  );
}
