import clsx from "clsx";
import type { CSSProperties, ReactNode } from "react";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/format";
import type { InvoiceView, TemplateId } from "@/lib/types";

/**
 * The invoice as a document, in one of seven templates. Paper is always white
 * whatever the app theme, so it prints and screenshots the same everywhere.
 * The business's brand colour drives the accents through the --brand variable.
 *
 * Every template shows the same facts in the same order: who, when, what,
 * how much, how to pay. Only the styling changes, so switching templates can
 * never hide information.
 */

type TableStyle = "lines" | "grid" | "airy" | "striped";

const SERIF = "font-[Georgia,'Times_New_Roman',serif]";

const look: Record<TemplateId, { table: TableStyle; serif: boolean; labelBrand: boolean }> = {
  clean: { table: "lines", serif: false, labelBrand: false },
  bold: { table: "lines", serif: false, labelBrand: false },
  classic: { table: "grid", serif: true, labelBrand: false },
  modern: { table: "lines", serif: false, labelBrand: true },
  minimal: { table: "airy", serif: false, labelBrand: false },
  elegant: { table: "airy", serif: true, labelBrand: true },
  corporate: { table: "striped", serif: false, labelBrand: false },
};

export function InvoicePaper({ invoice, className }: { invoice: InvoiceView; className?: string }) {
  const t = invoice.template in look ? invoice.template : "clean";
  const cfg = look[t];
  const style = {
    "--brand": invoice.business.brandColor,
    "--brand-soft": `color-mix(in srgb, ${invoice.business.brandColor} 8%, white)`,
  } as CSSProperties;

  return (
    <article
      style={style}
      className={clsx(
        "relative w-full overflow-hidden rounded-lg bg-white text-[13px] leading-relaxed text-slate-800 shadow-lg ring-1 ring-slate-900/5 sm:text-sm",
        className,
      )}
      aria-label={`Invoice ${invoice.number ?? "draft"} from ${invoice.business.name}`}
    >
      {t === "modern" ? (
        <ModernLayout invoice={invoice} />
      ) : (
        <>
          <Header invoice={invoice} t={t} />
          <div className={clsx("px-6 pb-8", t === "minimal" || t === "elegant" ? "sm:px-12" : "sm:px-10")}>
            {t !== "corporate" && <Parties invoice={invoice} serif={cfg.serif} labelBrand={cfg.labelBrand} centered={t === "elegant"} />}
            {t === "corporate" && <BilledTo invoice={invoice} />}
            <Items invoice={invoice} style={cfg.table} serif={cfg.serif} />
            <Totals invoice={invoice} serif={cfg.serif} boxed={t === "corporate"} />
            <PayAndNotes invoice={invoice} serif={cfg.serif} labelBrand={cfg.labelBrand} />
            <Footer invoice={invoice} centered={t === "elegant"} />
          </div>
        </>
      )}
    </article>
  );
}

/* ----------------------------------------------------------------------------
 * Headers
 * ------------------------------------------------------------------------- */

function Header({ invoice, t }: { invoice: InvoiceView; t: TemplateId }) {
  const money = (k: number) => formatMoney(k, invoice.currency);
  const balance = Math.max(0, invoice.totalKobo - invoice.amountPaidKobo);
  const number = invoice.number ?? "Draft";

  if (t === "bold") {
    return (
      <header className="bg-[var(--brand)] px-6 pt-7 pb-8 text-white sm:px-10">
        <div className="flex items-start justify-between gap-4">
          <BusinessMark invoice={invoice} inverted />
          <div className="text-right">
            <p className="text-xs font-semibold tracking-[0.2em] uppercase opacity-80">Invoice</p>
            <p className="font-mono text-sm">{number}</p>
          </div>
        </div>
        <div className="mt-8">
          <p className="text-xs font-medium tracking-wider uppercase opacity-80">Amount due</p>
          <p className="tabular mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{money(balance)}</p>
          <p className="mt-1 text-sm opacity-90">Due {formatDate(invoice.dueDate)}</p>
        </div>
      </header>
    );
  }

  if (t === "minimal") {
    const b = invoice.business;
    return (
      <header className="px-6 pt-10 sm:px-12">
        <div className="flex items-start justify-between gap-4 text-xs text-slate-500">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900">{b.name}</p>
            {(b.phone || b.email) && <p>{[b.phone, b.email].filter(Boolean).join(" · ")}</p>}
            {b.address && <p className="whitespace-pre-line">{b.address}</p>}
          </div>
          <p className="font-mono">{number}</p>
        </div>
        <div className="mt-12 flex flex-wrap items-end justify-between gap-4">
          <h2 className="flex items-center gap-3 text-4xl font-light tracking-tight text-slate-900 sm:text-5xl">
            <span aria-hidden className="size-2.5 rounded-full bg-[var(--brand)]" />
            Invoice
          </h2>
          <div className="text-right">
            <p className="text-[11px] tracking-[0.2em] text-slate-400 uppercase">Amount due</p>
            <p className="tabular text-2xl font-semibold text-slate-900">{money(balance)}</p>
          </div>
        </div>
      </header>
    );
  }

  if (t === "elegant") {
    const b = invoice.business;
    return (
      <header className="px-6 pt-10 text-center sm:px-12">
        <div className="flex justify-center">
          <LogoOrInitials invoice={invoice} size="size-11" />
        </div>
        <p className={clsx("mt-3 text-2xl text-slate-900 sm:text-[28px]", SERIF)}>{b.name}</p>
        <p className="mt-1 text-[11px] tracking-[0.18em] text-slate-500 uppercase">
          {[b.address?.split("\n")[0], b.phone, b.email].filter(Boolean).join("  ·  ")}
        </p>
        <div className="mx-auto mt-6 h-[5px] max-w-md border-y border-[var(--brand)]" aria-hidden />
        <p className={clsx("mt-4 text-sm tracking-[0.35em] text-[var(--brand)] uppercase", SERIF)}>
          Invoice <span className="text-slate-400">·</span> <span className="font-mono tracking-normal text-slate-600">{number}</span>
        </p>
      </header>
    );
  }

  if (t === "corporate") {
    return (
      <header className="border-t-[6px] border-[var(--brand)] px-6 pt-7 sm:px-10">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <BusinessMark invoice={invoice} />
          <dl className="grid shrink-0 grid-cols-2 overflow-hidden rounded-md border border-slate-200 text-xs sm:w-72">
            <SummaryCell label="Invoice no." value={<span className="font-mono">{number}</span>} />
            <SummaryCell label="Amount due" value={<span className="tabular font-bold">{money(balance)}</span>} strong />
            <SummaryCell label="Issued" value={formatDate(invoice.issueDate)} />
            <SummaryCell label="Due" value={formatDate(invoice.dueDate)} />
          </dl>
        </div>
      </header>
    );
  }

  // clean and classic
  const classic = t === "classic";
  return (
    <header className={clsx("px-6 pt-8 sm:px-10", t === "clean" && "border-t-4 border-[var(--brand)]")}>
      <div className={clsx("flex gap-4", classic ? "flex-col items-center text-center" : "items-start justify-between")}>
        <BusinessMark invoice={invoice} centered={classic} />
        <div className={clsx(classic ? "mt-2" : "text-right")}>
          <p className={clsx("font-bold tracking-[0.2em] text-[var(--brand)] uppercase", classic ? clsx("text-xl", SERIF) : "text-xs")}>Invoice</p>
          <p className="font-mono text-sm text-slate-600">{number}</p>
        </div>
      </div>
      {classic && <hr className="mt-6 border-slate-300" />}
    </header>
  );
}

function SummaryCell({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <div className={clsx("border-slate-200 px-3 py-2 odd:border-r [&:nth-child(-n+2)]:border-b", strong ? "bg-[var(--brand-soft)]" : "bg-slate-50")}>
      <dt className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-900">{value}</dd>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Modern: a tinted side panel carries the who and how-to-pay; the main column
 * carries the what and how much. Stacks on phones.
 * ------------------------------------------------------------------------- */

function ModernLayout({ invoice }: { invoice: InvoiceView }) {
  const money = (k: number) => formatMoney(k, invoice.currency);
  const balance = Math.max(0, invoice.totalKobo - invoice.amountPaidKobo);
  const b = invoice.business;
  return (
    <div className="grid sm:grid-cols-[36%_1fr]">
      <aside className="flex flex-col gap-6 bg-[var(--brand-soft)] px-6 py-8 sm:px-7">
        <div>
          <LogoOrInitials invoice={invoice} size="size-12" />
          <p className="mt-3 text-base font-bold text-slate-900">{b.name}</p>
          {(b.phone || b.email) && <p className="text-xs break-words text-slate-600">{[b.phone, b.email].filter(Boolean).join(" · ")}</p>}
          {b.address && <p className="text-xs whitespace-pre-line text-slate-600">{b.address}</p>}
        </div>
        <ClientBlock invoice={invoice} labelBrand />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-1">
          <div>
            <Label brand>Issued</Label>
            <p className="text-slate-900">{formatDate(invoice.issueDate)}</p>
          </div>
          <div>
            <Label brand>Due</Label>
            <p className="text-slate-900">{formatDate(invoice.dueDate)}</p>
          </div>
        </div>
        {b.accountNumber && (
          <div>
            <Label brand>Pay by bank transfer</Label>
            <p className="text-slate-900">{b.bankName}</p>
            <p className="font-mono text-base font-semibold tracking-wide text-slate-900">{b.accountNumber}</p>
            <p className="text-slate-600">{b.accountName}</p>
          </div>
        )}
      </aside>
      <div className="px-6 py-8 sm:px-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight text-[var(--brand)]">Invoice</h2>
            <p className="font-mono text-sm text-slate-500">{invoice.number ?? "Draft"}</p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Amount due</p>
            <p className="tabular text-xl font-bold text-slate-900">{money(balance)}</p>
          </div>
        </div>
        <Items invoice={invoice} style="lines" />
        <Totals invoice={invoice} />
        {invoice.notes && (
          <section className="mt-8 border-t border-slate-200 pt-6">
            <Label brand>Notes</Label>
            <p className="whitespace-pre-line text-slate-600">{invoice.notes}</p>
          </section>
        )}
        <Footer invoice={invoice} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Shared blocks
 * ------------------------------------------------------------------------- */

function Parties({ invoice, serif, labelBrand, centered }: { invoice: InvoiceView; serif?: boolean; labelBrand?: boolean; centered?: boolean }) {
  return (
    <section className={clsx("mt-8 grid grid-cols-2 gap-x-6 gap-y-4", centered ? "text-center sm:grid-cols-3" : "sm:grid-cols-[1.4fr_1fr_1fr]")}>
      <div className="col-span-2 sm:col-span-1">
        <ClientBlock invoice={invoice} serif={serif} labelBrand={labelBrand} />
      </div>
      <div>
        <Label serif={serif} brand={labelBrand}>
          Issued
        </Label>
        <p className="text-slate-900">{formatDate(invoice.issueDate)}</p>
      </div>
      <div>
        <Label serif={serif} brand={labelBrand}>
          Due
        </Label>
        <p className="text-slate-900">{formatDate(invoice.dueDate)}</p>
      </div>
    </section>
  );
}

function BilledTo({ invoice }: { invoice: InvoiceView }) {
  return (
    <section className="mt-7">
      <ClientBlock invoice={invoice} />
    </section>
  );
}

function ClientBlock({ invoice, serif, labelBrand }: { invoice: InvoiceView; serif?: boolean; labelBrand?: boolean }) {
  const c = invoice.client;
  return (
    <div>
      <Label serif={serif} brand={labelBrand}>
        Billed to
      </Label>
      {c ? (
        <>
          <p className="font-semibold text-slate-900">{c.name}</p>
          {c.address && <p className="whitespace-pre-line text-slate-600">{c.address}</p>}
          {c.email && <p className="break-words text-slate-600">{c.email}</p>}
          {c.phone && <p className="text-slate-600">{c.phone}</p>}
          {c.tin && <p className="text-slate-600">TIN {c.tin}</p>}
        </>
      ) : (
        <p className="text-slate-400">No client yet</p>
      )}
    </div>
  );
}

function Items({ invoice, style, serif }: { invoice: InvoiceView; style: TableStyle; serif?: boolean }) {
  const money = (k: number) => formatMoney(k, invoice.currency);
  const grid = style === "grid";
  const cell = grid ? "border border-slate-300 px-3" : "";
  const headRow = {
    lines: "border-b border-slate-200 text-slate-500",
    grid: "bg-slate-50 text-slate-500",
    airy: "border-b border-slate-900/80 text-slate-400",
    striped: "bg-[var(--brand)] text-white",
  }[style];
  const bodyRow = {
    lines: "border-b border-slate-100",
    grid: "",
    airy: "border-b border-dotted border-slate-200",
    striped: "even:bg-slate-50",
  }[style];
  const pad = style === "airy" ? "py-4" : "py-3";
  const edge = style === "striped" ? "first:pl-3 last:pr-3" : "";

  return (
    <table className={clsx("mt-8 w-full border-collapse", grid && "border border-slate-300")}>
      <thead>
        <tr className={clsx("text-left text-[11px] font-semibold tracking-wider uppercase", headRow, serif && style === "airy" && SERIF)}>
          <th className={clsx("py-2.5 pr-2 font-semibold", cell, edge)}>Description</th>
          <th className={clsx("w-12 py-2.5 text-right font-semibold", cell, edge)}>Qty</th>
          <th className={clsx("hidden py-2.5 pl-2 text-right font-semibold sm:table-cell", cell, edge)}>Price</th>
          <th className={clsx("py-2.5 pl-2 text-right font-semibold", cell, edge)}>Amount</th>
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
          <tr key={i} className={clsx("align-top", bodyRow)}>
            <td className={clsx(pad, "pr-2 text-slate-900", cell, edge)}>
              {it.description || <span className="text-slate-400">Untitled item</span>}
              <span className="tabular block text-xs text-slate-500 sm:hidden">
                {it.quantity} × {money(it.unitPriceKobo)}
              </span>
            </td>
            <td className={clsx("tabular text-right", pad, cell, edge)}>{it.quantity}</td>
            <td className={clsx("tabular hidden pl-2 text-right sm:table-cell", pad, cell, edge)}>{money(it.unitPriceKobo)}</td>
            <td className={clsx("tabular pl-2 text-right font-medium text-slate-900", pad, cell, edge)}>{money(it.lineTotalKobo)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Totals({ invoice, serif, boxed }: { invoice: InvoiceView; serif?: boolean; boxed?: boolean }) {
  const money = (k: number) => formatMoney(k, invoice.currency);
  const balance = Math.max(0, invoice.totalKobo - invoice.amountPaidKobo);
  return (
    <section className="mt-6 flex items-start justify-between gap-4">
      {invoice.status === "paid" ? <PaidStamp /> : <span />}
      <dl className={clsx("tabular w-full max-w-72 space-y-1.5", boxed && "rounded-md border border-slate-200 bg-slate-50 p-4")}>
        <Row label="Subtotal" value={money(invoice.subtotalKobo)} />
        {invoice.discountKobo > 0 && <Row label="Discount" value={`−${money(invoice.discountKobo)}`} />}
        {invoice.vatMode !== "off" && <Row label={invoice.vatMode === "inclusive" ? "VAT 7.5% (included)" : "VAT 7.5%"} value={money(invoice.vatKobo)} />}
        {invoice.shippingKobo > 0 && <Row label="Delivery" value={money(invoice.shippingKobo)} />}
        <div className="mt-2 flex items-baseline justify-between border-t border-slate-300 pt-3">
          <dt className={clsx("font-semibold text-slate-900", serif && SERIF)}>Total</dt>
          <dd className={clsx("text-lg font-bold text-slate-900", serif && SERIF)}>{money(invoice.totalKobo)}</dd>
        </div>
        {invoice.amountPaidKobo > 0 && (
          <>
            <Row label="Paid" value={`−${money(invoice.amountPaidKobo)}`} />
            <div className="flex items-baseline justify-between rounded-md bg-[var(--brand-soft)] px-3 py-2">
              <dt className="font-semibold text-slate-900">Balance due</dt>
              <dd className="font-bold text-slate-900">{money(balance)}</dd>
            </div>
          </>
        )}
      </dl>
    </section>
  );
}

function PayAndNotes({ invoice, serif, labelBrand }: { invoice: InvoiceView; serif?: boolean; labelBrand?: boolean }) {
  const b = invoice.business;
  if (!b.accountNumber && !invoice.notes) return null;
  return (
    <section className="mt-8 grid gap-6 border-t border-slate-200 pt-6 sm:grid-cols-2">
      {b.accountNumber && (
        <div>
          <Label serif={serif} brand={labelBrand}>
            Pay by bank transfer
          </Label>
          <p className="text-slate-900">{b.bankName}</p>
          <p className="font-mono text-base font-semibold tracking-wide text-slate-900">{b.accountNumber}</p>
          <p className="text-slate-600">{b.accountName}</p>
        </div>
      )}
      {invoice.notes && (
        <div>
          <Label serif={serif} brand={labelBrand}>
            Notes
          </Label>
          <p className="whitespace-pre-line text-slate-600">{invoice.notes}</p>
        </div>
      )}
    </section>
  );
}

function Footer({ invoice, centered }: { invoice: InvoiceView; centered?: boolean }) {
  const ids = [invoice.business.rcNumber && `RC ${invoice.business.rcNumber}`, invoice.business.tin && `TIN ${invoice.business.tin}`].filter(Boolean).join(" · ");
  return (
    <footer className={clsx("mt-10 flex flex-wrap items-center gap-2 text-xs text-slate-400", centered ? "flex-col justify-center" : "justify-between")}>
      <span>{ids}</span>
      <span>Made with Billam</span>
    </footer>
  );
}

function LogoOrInitials({ invoice, size, inverted }: { invoice: InvoiceView; size: string; inverted?: boolean }) {
  const b = invoice.business;
  return b.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- logos come from user storage at unknown sizes
    <img src={b.logoUrl} alt="" className={clsx(size, "shrink-0 rounded-md object-contain", inverted && "bg-white p-1")} />
  ) : (
    <span aria-hidden className={clsx(size, "grid shrink-0 place-items-center rounded-md text-lg font-bold", inverted ? "bg-white/20 text-white" : "bg-[var(--brand)] text-white")}>
      {initials(b.name)}
    </span>
  );
}

function BusinessMark({ invoice, inverted, centered }: { invoice: InvoiceView; inverted?: boolean; centered?: boolean }) {
  const b = invoice.business;
  return (
    <div className={clsx("flex min-w-0 items-center gap-3", centered && "flex-col")}>
      <LogoOrInitials invoice={invoice} size="size-12" inverted={inverted} />
      <div className={clsx("min-w-0", centered && "text-center")}>
        <p className={clsx("truncate text-base font-bold", inverted ? "text-white" : "text-slate-900")}>{b.name}</p>
        <p className={clsx("text-xs", inverted ? "text-white/80" : "text-slate-500")}>{[b.phone, b.email].filter(Boolean).join(" · ")}</p>
        {b.address && <p className={clsx("text-xs whitespace-pre-line", inverted ? "text-white/80" : "text-slate-500")}>{b.address}</p>}
      </div>
    </div>
  );
}

function Label({ children, serif, brand }: { children: ReactNode; serif?: boolean; brand?: boolean }) {
  return (
    <p className={clsx("mb-1 text-[11px] font-semibold tracking-wider uppercase", brand ? "text-[var(--brand)]" : "text-slate-500", serif && SERIF)}>{children}</p>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-slate-600">
      <dt>{label}</dt>
      <dd className="text-slate-900">{value}</dd>
    </div>
  );
}

/** Sits in the empty space beside the totals, so it never covers anything. */
function PaidStamp() {
  return (
    <div
      aria-hidden
      className="pointer-events-none mt-4 shrink-0 rotate-[-10deg] rounded-md border-[3px] border-green-600 px-3 py-1 text-lg font-black tracking-widest text-green-600 sm:ml-2 sm:text-xl"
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
