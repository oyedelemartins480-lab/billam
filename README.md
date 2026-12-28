# Billam

**Send a proper invoice in 60 seconds. Get paid on the same link.**

**Live:** [billam.wmars.live](https://billam.wmars.live)

Billam is an invoicing web app for Nigerian small businesses. You create a branded invoice from your phone, share it on WhatsApp or email, and your customer pays by card, bank transfer or USSD from the same link. Billam marks the invoice paid, sends a receipt, and chases late payers with reminders.

![Billam landing page](docs/screenshots/landing.png)

<p align="center">
  <img src="docs/screenshots/customer-mobile.png" width="270" alt="What the customer sees on their phone" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/pdf.png" width="340" alt="The generated PDF invoice" />
</p>

![The invoice builder with live preview](docs/screenshots/builder.png)

## Why it exists

Most small businesses in Lagos still bill through WhatsApp chats, Word templates and screenshots of an account number. Nobody knows who owes what, and nobody gets reminded. The global tools don't support Paystack natively or price in dollars.

The timing also matters. Nigeria's e-invoicing mandate (the NRS Merchant Buyer Solution) reaches businesses under ₦1bn turnover in July 2027, and a PDF sent by email won't count as an e-invoice. Billam stores every invoice as structured data, with fields ready for the Invoice Reference Number, so connecting to the NRS later is an integration, not a rewrite.

## Features

- **60-second builder.** A live preview, saved clients and items that autofill, due-date presets, 7.5% VAT (added on top or included), discounts and delivery fees. It autosaves as you type.
- **Try before signing up.** Visitors build an invoice as guests. It's saved on their device and restored right after they sign in to send it.
- **Seven templates.** Clean, Bold, Classic, Modern, Minimal, Elegant and Corporate, each in the business's own logo and brand colour, picked from visual thumbnails. The colour is picked from the logo automatically.
- **A customer page that gets paid.** A mobile-first `/i/…` page with a Paystack pay button, bank details with one-tap copy, a PDF download and a premium WhatsApp link preview (dynamic Open Graph image).
- **Payments you can trust.** Webhooks are signature-checked and re-verified with Paystack, and recording is idempotent per reference. Part payments, manual transfer or cash entries with undo, and automatic receipts are all supported.
- **Reminders.** Emails go out the day before the due date, on it, and 3 and 7 days late. They stop the moment the invoice is paid. Overdue status is flagged daily.
- **Dashboard.** Shows outstanding, overdue and paid this month, a "needs attention" list with one-tap reminders, and an activity feed (sent, opened, paid).
- **Real records.** Numbers run in sequence with no gaps or repeats, and sent invoices are locked at the database level. Every action shows on a per-invoice timeline. CSV export is available for accountants.
- **Built for real conditions.** Mobile-first at 360px, thumb-zone actions, dark mode, reduced motion, 48px tap targets, ₦ formatting and +234 WhatsApp numbers.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Server Actions), React 19, TypeScript |
| UI | Tailwind CSS v4 with design tokens, Lucide icons, Plus Jakarta Sans |
| Database and auth | Supabase: Postgres with row-level security, magic link and Google sign-in, Storage for logos |
| Payments | Paystack (card, transfer, USSD) |
| Email | Resend |
| PDF | @react-pdf/renderer with an embedded font that includes the ₦ glyph |
| Validation | Zod, shared by forms and server actions |
| Testing | Vitest (money logic), embedded Postgres (schema, RLS, lifecycle), GitHub Actions CI |
| Hosting | Vercel, plus Vercel Cron for daily reminders |

## Architecture

```mermaid
flowchart LR
  Owner[Business owner] --> App
  Customer[Their customer] -->|opens /i/ link| App
  subgraph App[Next.js on Vercel]
    Pages[Pages and server actions]
    API[API routes: pay, webhook, PDF, export]
    Cron[Daily reminder cron]
  end
  App --> DB[(Supabase Postgres + RLS)]
  API <-->|checkout and signed webhook| Paystack
  Cron --> Resend
  Pages --> Resend
```

### Decisions worth knowing

- **Money is integer kobo.** All money is stored as kobo (₦1 = 100). Totals are always recomputed on the server from the line items; totals sent by the browser are ignored. VAT is charged after the discount, which is shared across lines by value.
- **Sent invoices are immutable.** A Postgres trigger rejects any content change once an invoice leaves draft, and another blocks changes to its line items. A correction means voiding and reissuing, which is how auditors expect it.
- **Numbers are assigned on send, atomically.** `send_invoice()` increments the business's counter inside a row lock, so two invoices can never share a number and drafts never burn numbers.
- **Customers never touch tables.** Public pages call `get_public_invoice()`, a security-definer function that returns only customer-safe fields. Share links use a random 12-character id, so invoice numbers can't be guessed.
- **Webhook-proof payments.** Every Paystack reference is verified with Paystack's API before it is recorded. `record_payment()` is idempotent on the reference, so a webhook retry and the browser callback can both arrive without double-counting.
- **Graceful degradation.** Without Paystack keys, invoices show bank-transfer details only. Without Resend, emails are logged to the console. The landing page, the `/sample` invoice and the guest builder run with no backend at all.

### Data model

`businesses` → `clients`, `items`, `invoices` → `invoice_items`, `payments`, `invoice_events`, `reminders`. The full schema, RLS policies and functions are in [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql).

## Getting started

### 1. Install

```bash
git clone https://github.com/oyedelemartins480-lab/billam.git
cd billam
npm install
cp .env.example .env.local
```

### 2. Create the database (Supabase, free tier)

1. Create a project at [supabase.com](https://supabase.com).
2. Tables are created for you: `npm run build` runs `scripts/migrate.mjs`, which applies every file in `supabase/migrations/` once, in order, using `POSTGRES_URL_NON_POOLING` (set automatically by Vercel's Supabase integration). To do it by hand instead, run the files in order in the Supabase SQL Editor.
3. Under **Authentication → URL Configuration**, set the Site URL to your app URL and add `http://localhost:3000/auth/callback` (and your production URL's `/auth/callback`) to the Redirect URLs.
4. Optional: enable **Google** under Authentication → Providers.
5. Copy the project URL, the anon key and the service-role key into `.env.local`.

### 3. Payments and email (optional)

- **Paystack:** put your `sk_test_…` key in `PAYSTACK_SECRET_KEY`. In the Paystack dashboard, set the webhook URL to `https://your-domain/api/webhooks/paystack`.
- **Resend:** add `RESEND_API_KEY` and an `EMAIL_FROM` on a domain you've verified.

### 4. Run

```bash
npm run dev
```

Open http://localhost:3000. With no environment variables set, you can still explore the landing page, `/sample` and the guest builder at `/invoices/new`.

### Deploy

Import the repo into Vercel, add the same environment variables plus `CRON_SECRET`, and deploy. `vercel.json` schedules the reminder job daily at 08:00 Lagos time.

## Testing

```bash
npm run check     # typecheck + lint + unit tests
npm run test:db   # starts a throwaway Postgres and runs the 23 database checks
```

The database suite runs the real migration and then proves these behaviours:

- One business can't read, send or pay another business's invoices.
- Drafts are never public.
- Numbers are sequential.
- Sent invoices are frozen.
- Partial and full payments settle correctly, and a webhook retry is a no-op.
- Voiding and undo restore the right status.
- No one can forge a payment event.

## Roadmap

- [ ] Quotes that convert to invoices
- [ ] Recurring invoices
- [ ] Multi-currency (USD, GBP, EUR)
- [ ] Credit notes
- [ ] Installable PWA with offline drafts
- [ ] WhatsApp reminders through the WhatsApp Business API
- [ ] Team members and roles
- [ ] NRS e-invoicing submission through an accredited Access Point Provider

## Notes

VAT and e-invoicing details reflect Nigerian rules as of December 2026 and are not tax or legal advice.

Built by [Martins Oyedele](https://github.com/oyedelemartins480-lab).
