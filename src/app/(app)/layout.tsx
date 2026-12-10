import Link from "next/link";
import { LogOut } from "lucide-react";
import { BottomNav, SideNav } from "@/components/app-nav";
import { Logo } from "@/components/ui";
import { getBusiness, getUser } from "@/lib/data";
import { signOut } from "@/app/login/actions";
import { initials } from "@/components/invoice/invoice-paper";

// Reads the session cookie on every request.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  const business = user ? await getBusiness() : null;

  // Guests (trying the builder) and users mid-onboarding get a minimal frame.
  if (!user || !business) {
    return (
      <div className="min-h-dvh">
        <header className="border-b border-border bg-surface">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-6">
            <Link href="/" aria-label="Billam home">
              <Logo />
            </Link>
            {!user && (
              <Link href="/login" className="rounded-md px-3 py-2 text-sm font-semibold hover:bg-surface-2">
                Sign in
              </Link>
            )}
          </div>
        </header>
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-surface px-4 py-5 lg:flex">
        <Link href="/dashboard" className="mb-6 px-2" aria-label="Billam dashboard">
          <Logo />
        </Link>
        <SideNav />
        <div className="mt-auto flex items-center gap-3 rounded-md border border-border p-2.5">
          {business.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={business.logo_url} alt="" className="size-9 rounded-md object-contain" />
          ) : (
            <span className="grid size-9 place-items-center rounded-md text-sm font-bold text-white" style={{ background: business.brand_color }}>
              {initials(business.name)}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{business.name}</p>
            <p className="truncate text-xs text-subtle">{user.email}</p>
          </div>
          <form action={signOut}>
            <button type="submit" className="grid size-9 place-items-center rounded-md text-subtle hover:bg-surface-2 hover:text-ink" aria-label="Sign out">
              <LogOut className="size-4" aria-hidden />
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0 pb-24 lg:pb-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-bg/85 px-4 backdrop-blur-md lg:hidden">
          <Link href="/dashboard" aria-label="Billam dashboard">
            <Logo />
          </Link>
          <Link href="/settings" aria-label="Business settings">
            {business.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={business.logo_url} alt="" className="size-9 rounded-full object-contain ring-1 ring-border" />
            ) : (
              <span className="grid size-9 place-items-center rounded-full text-sm font-bold text-white" style={{ background: business.brand_color }}>
                {initials(business.name)}
              </span>
            )}
          </Link>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-10">{children}</main>
      </div>
      <BottomNav />
    </div>
  );
}
