import Link from "next/link";
import { ArrowRight, BellRing, CheckCircle2, CreditCard, FileCheck2, MessageCircle, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { InvoicePaper } from "@/components/invoice/invoice-paper";
import { LinkButton, Logo } from "@/components/ui";
import { sampleInvoice } from "@/lib/sample";
import { TEMPLATES } from "@/lib/templates";

const SHOWCASE_COLOURS = ["#4F46E5", "#0F766E", "#9A3412", "#7C3AED", "#111827", "#B45309", "#0369A1"];
import { formatMoney } from "@/lib/money";
import { getUser } from "@/lib/data";

// Reads the session cookie on every request.
export const dynamic = "force-dynamic";

export default async function Landing() {
  const user = await getUser();
  const sample = sampleInvoice("clean");

  return (
    <div className="overflow-x-clip">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-bg/80 backdrop-blur-md">
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-6" aria-label="Main">
          <Link href="/" aria-label="Billam home">
            <Logo />
          </Link>
          <div className="flex items-center gap-1 sm:gap-2">
            <Link href="#how" className="hidden rounded-md px-3 py-2 text-sm font-medium text-muted hover:text-ink sm:inline">
              How it works
            </Link>
            <Link href="#pricing" className="hidden rounded-md px-3 py-2 text-sm font-medium text-muted hover:text-ink sm:inline">
              Pricing
            </Link>
            {user ? (
              <LinkButton href="/dashboard" size="sm">
                Open dashboard
              </LinkButton>
            ) : (
              <>
                <Link href="/login" className="rounded-md px-3 py-2 text-sm font-medium text-ink hover:bg-surface-2">
                  Sign in
                </Link>
                <LinkButton href="/invoices/new" size="sm" className="hidden sm:inline-flex">
                  Create invoice
                </LinkButton>
              </>
            )}
          </div>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="relative">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[640px] bg-[radial-gradient(60%_50%_at_70%_20%,color-mix(in_srgb,var(--primary)_14%,transparent),transparent)]"
          />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-12 pb-16 md:px-6 md:pt-16 lg:grid-cols-[1.05fr_1fr] lg:items-start lg:gap-8">
            <div className="animate-rise lg:pt-12">
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-sm font-medium text-muted shadow-sm">
                <Sparkles className="size-4 text-primary" aria-hidden /> Built for Nigerian businesses
              </p>
              <h1 className="text-[40px] leading-[1.05] font-extrabold tracking-tight sm:text-5xl lg:text-[54px]">
                Send a proper invoice in <span className="text-primary">60 seconds.</span> Get paid on the same link.
              </h1>
              <p className="mt-5 max-w-xl text-lg text-muted">
                Branded invoices your corporate clients respect, a pay button that takes card and transfer, and reminders
                that chase payment so you don&apos;t have to.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <LinkButton href={user ? "/invoices/new" : "/invoices/new"} size="lg">
                  Create your first invoice <ArrowRight className="size-5" aria-hidden />
                </LinkButton>
                <LinkButton href="/sample" variant="secondary" size="lg">
                  See what your customer sees
                </LinkButton>
              </div>
              <p className="mt-4 text-sm text-subtle">Free to start. No card. Sign up only when you send.</p>
            </div>

            <div className="relative mx-auto w-full max-w-[520px] lg:mx-0">
              <div className="animate-rise [animation-delay:120ms]">
                <div className="origin-top rotate-[1.5deg] transition-transform duration-500 ease-out hover:rotate-0">
                  <InvoicePaper invoice={sample} />
                </div>
              </div>
              <WhatsAppBubble total={formatMoney(sample.totalKobo)} />
            </div>
          </div>
        </section>

        {/* Proof strip */}
        <section className="border-y border-border bg-surface">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 md:grid-cols-4 md:px-6">
            {[
              { icon: Zap, title: "Under 60 seconds", body: "Saved clients and items" },
              { icon: MessageCircle, title: "WhatsApp-ready", body: "Link previews that look premium" },
              { icon: CreditCard, title: "Pay link built in", body: "Card, transfer and USSD" },
              { icon: FileCheck2, title: "VAT done right", body: "7.5%, inclusive or exclusive" },
            ].map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex items-start gap-3">
                <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="text-sm text-muted">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 md:px-6">
          <h2 className="text-3xl font-bold md:text-4xl">Three steps. No accountant needed.</h2>
          <p className="mt-3 max-w-2xl text-lg text-muted">
            Billam replaces the Word template, the screenshot of your account number and the awkward &ldquo;please have you
            paid?&rdquo; message.
          </p>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              { n: "1", title: "Fill it in", body: "Pick a client, add items from your list, and watch the invoice build itself as you type." },
              { n: "2", title: "Send the link", body: "Share on WhatsApp or email in one tap. You can see the moment your customer opens it." },
              { n: "3", title: "Get paid", body: "They pay by card or transfer on the same page. Billam marks it paid and sends a receipt." },
            ].map((s) => (
              <li key={s.n} className="rounded-lg border border-border bg-surface p-6 shadow-sm">
                <span className="grid size-10 place-items-center rounded-full bg-primary-soft font-bold text-primary">{s.n}</span>
                <h3 className="mt-4 text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Templates */}
        <section className="border-y border-border bg-surface-2/60">
          <div className="mx-auto max-w-6xl px-4 pt-20 md:px-6">
            <h2 className="text-3xl font-bold md:text-4xl">Seven templates. Your logo, your colour.</h2>
            <p className="mt-3 max-w-2xl text-lg text-muted">
              From quiet and minimal to bold and corporate. Switch any time; every template shows the same facts, so nothing gets lost.
            </p>
          </div>
          <div className="mx-auto max-w-6xl px-4 pb-20 md:px-6">
            <ul className="-mx-4 mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-4 md:-mx-6 md:px-6" aria-label="Invoice templates">
              {TEMPLATES.map((t, i) => (
                <li key={t.id} className="w-[260px] shrink-0 snap-start sm:w-[300px]">
                  <figure>
                    <div className="h-[340px] overflow-hidden rounded-lg [mask-image:linear-gradient(to_bottom,black_78%,transparent)] sm:h-[380px]">
                      <div className="origin-top-left scale-50" style={{ width: "200%" }}>
                        <InvoicePaper invoice={sampleInvoice(t.id, SHOWCASE_COLOURS[i % SHOWCASE_COLOURS.length])} />
                      </div>
                    </div>
                    <figcaption className="mt-3">
                      <span className="font-semibold">{t.name}</span>
                      <span className="block text-sm text-muted">{t.bestFor}</span>
                    </figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto max-w-6xl px-4 py-20 md:px-6">
          <div className="grid gap-5 md:grid-cols-2">
            <Feature icon={CreditCard} title="A pay button on every invoice">
              Customers pay with card, bank transfer or USSD through Paystack. Billam confirms the payment, marks the
              invoice paid and emails a receipt. No more &ldquo;I&apos;ve sent it, check your account.&rdquo;
            </Feature>
            <Feature icon={BellRing} title="Reminders that chase for you">
              A polite email goes out the day before the due date, on the day, then 3 and 7 days after. They stop the
              moment the invoice is paid.
            </Feature>
            <Feature icon={CheckCircle2} title="Know who owes what">
              Your dashboard shows money outstanding, what&apos;s overdue and who has opened your invoice but not paid.
            </Feature>
            <Feature icon={ShieldCheck} title="Records you can trust">
              Sent invoices are locked, numbers never repeat, and every payment is tied to a reference. Exactly what an
              auditor or a big client expects.
            </Feature>
          </div>
        </section>

        {/* E-invoicing */}
        <section className="px-4 md:px-6">
          <div className="mx-auto max-w-6xl overflow-hidden rounded-xl bg-[#111827] px-6 py-12 text-white md:px-12">
            <p className="text-sm font-semibold tracking-wider text-indigo-300 uppercase">Ready for July 2027</p>
            <h2 className="mt-3 max-w-3xl text-3xl font-bold md:text-4xl">
              E-invoicing reaches businesses under ₦1bn turnover next.
            </h2>
            <p className="mt-4 max-w-2xl text-lg text-slate-300">
              The Nigeria Revenue Service&apos;s e-invoicing system goes live for emerging taxpayers on 1 July 2027. A PDF on
              email won&apos;t count. Billam stores every invoice as structured data from day one, so connecting to the NRS
              system is an update, not a migration.
            </p>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 md:px-6">
          <h2 className="text-center text-3xl font-bold md:text-4xl">Simple pricing</h2>
          <div className="mx-auto mt-10 grid max-w-3xl gap-5 md:grid-cols-2">
            <div className="rounded-lg border-2 border-primary bg-surface p-7 shadow-md">
              <p className="font-semibold text-primary">Free</p>
              <p className="mt-2 text-4xl font-extrabold">₦0</p>
              <p className="text-muted">forever</p>
              <ul className="mt-6 space-y-2.5">
                {["Unlimited invoices", "Pay link with Paystack", "Email reminders", "3 templates with your branding", "PDF and receipts"].map((f) => (
                  <li key={f} className="flex gap-2">
                    <CheckCircle2 className="size-5 shrink-0 text-success" aria-hidden /> {f}
                  </li>
                ))}
              </ul>
              <LinkButton href="/invoices/new" className="mt-7 w-full">
                Start free
              </LinkButton>
            </div>
            <div className="rounded-lg border border-border bg-surface p-7">
              <p className="font-semibold text-muted">Pro · coming soon</p>
              <p className="mt-2 text-4xl font-extrabold">₦1,500</p>
              <p className="text-muted">per month</p>
              <ul className="mt-6 space-y-2.5 text-muted">
                {["Everything in Free", "Recurring invoices", "WhatsApp reminders", "Multi-currency", "Remove Billam branding"].map((f) => (
                  <li key={f} className="flex gap-2">
                    <CheckCircle2 className="size-5 shrink-0 text-subtle" aria-hidden /> {f}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-3xl px-4 pb-24 md:px-6">
          <h2 className="text-3xl font-bold">Questions</h2>
          <div className="mt-6 divide-y divide-border rounded-lg border border-border bg-surface">
            {[
              ["Do my customers need an account?", "No. They open the link, see the invoice and pay. That's it."],
              ["How do I receive the money?", "Paystack payments settle to your account. You can also show your bank details so customers can transfer directly, then mark the invoice paid."],
              ["Do I have to charge VAT?", "Only if you're VAT-registered. Businesses with turnover of ₦100m or less can usually leave VAT off. Check with your tax adviser."],
              ["Can I edit an invoice after sending it?", "No, and that's on purpose. Sent invoices are locked so your records stay trustworthy. Void it and send a new one instead."],
            ].map(([q, a]) => (
              <details key={q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {q}
                  <span aria-hidden className="text-xl text-subtle transition-transform duration-200 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-2 text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-sm text-muted md:flex-row md:items-center md:px-6">
          <Logo />
          <p>Made in Lagos by Martins Oyedele · Not tax or legal advice</p>
        </div>
      </footer>
    </div>
  );
}

function Feature({ icon: Icon, title, children }: { icon: typeof Zap; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-7 shadow-sm">
      <Icon className="size-6 text-primary" aria-hidden />
      <h3 className="mt-4 text-xl font-semibold">{title}</h3>
      <p className="mt-2 text-muted">{children}</p>
    </div>
  );
}

function WhatsAppBubble({ total }: { total: string }) {
  return (
    <div
      aria-hidden
      className="animate-rise absolute -bottom-12 -left-2 w-[260px] rounded-2xl rounded-bl-sm bg-[#d9fdd3] p-2 text-[13px] text-slate-900 shadow-lg [animation-delay:400ms] sm:-left-10"
    >
      <div className="overflow-hidden rounded-lg bg-white/70">
        <div className="h-1.5 bg-[#4F46E5]" />
        <div className="p-2.5">
          <p className="font-semibold">Invoice INV-0042 · Adaeze Events</p>
          <p className="text-slate-600">{total} due 24 Dec · Pay online</p>
          <p className="mt-1 text-xs text-slate-500">billam.app</p>
        </div>
      </div>
      <p className="px-1 pt-1.5">Hi Chioma, here&apos;s your invoice 🙏</p>
      <p className="px-1 text-right text-[10px] text-slate-500">12:41 ✓✓</p>
    </div>
  );
}
