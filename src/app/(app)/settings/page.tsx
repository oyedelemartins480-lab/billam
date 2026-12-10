import type { Metadata } from "next";
import Link from "next/link";
import { Download, LogOut, Package } from "lucide-react";
import { Card, PageHeader, buttonClass } from "@/components/ui";
import { DeleteAccount, SettingsForms } from "./settings-forms";
import { requireBusiness, getUser } from "@/lib/data";
import { signOut } from "@/app/login/actions";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const business = await requireBusiness();
  const user = await getUser();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" />
      <nav aria-label="Settings sections" className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1">
        {[
          ["business", "Business"],
          ["branding", "Branding"],
          ["payments", "Getting paid"],
          ["invoicing", "Invoicing"],
          ["reminders", "Reminders"],
          ["account", "Account"],
        ].map(([id, label]) => (
          <a key={id} href={`#${id}`} className="inline-flex min-h-10 shrink-0 items-center rounded-full border border-border bg-surface px-4 text-sm font-semibold text-muted hover:text-ink">
            {label}
          </a>
        ))}
      </nav>

      <SettingsForms business={business} />

      <Link href="/items" className="mt-6 flex min-h-14 items-center gap-3 rounded-lg border border-border bg-surface px-5 font-semibold hover:bg-surface-2 lg:hidden">
        <Package className="size-5 text-primary" aria-hidden /> Saved items
      </Link>

      <Card id="account" className="mt-6 scroll-mt-24 p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Account</h2>
        <p className="text-sm text-muted">Signed in as {user?.email}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a href="/api/export" className={buttonClass("secondary")}>
            <Download className="size-4" aria-hidden /> Export invoices (CSV)
          </a>
          <form action={signOut}>
            <button type="submit" className={buttonClass("secondary")}>
              <LogOut className="size-4" aria-hidden /> Sign out
            </button>
          </form>
        </div>
        <div className="mt-8 border-t border-border pt-6">
          <h3 className="font-semibold text-danger">Danger zone</h3>
          <div className="mt-3">
            <DeleteAccount />
          </div>
        </div>
      </Card>
    </div>
  );
}
