"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, LayoutDashboard, Package, Plus, Settings, Users } from "lucide-react";
import { cx } from "@/components/ui";

const items = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/invoices", label: "Invoices", icon: FileText },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/items", label: "Items", icon: Package },
  { href: "/settings", label: "Settings", icon: Settings },
];

const isActive = (path: string, href: string) =>
  href === "/invoices" ? path === "/invoices" || (path.startsWith("/invoices/") && path !== "/invoices/new") : path.startsWith(href);

export function SideNav() {
  const path = usePathname();
  return (
    <nav aria-label="App" className="flex flex-col gap-1">
      <Link
        href="/invoices/new"
        className="mb-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-primary px-4 font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary-hover"
      >
        <Plus className="size-5" aria-hidden /> New invoice
      </Link>
      {items.map(({ href, label, icon: Icon }) => {
        const active = isActive(path, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "flex min-h-11 items-center gap-3 rounded-md px-3 font-medium transition-colors",
              active ? "bg-primary-soft text-primary" : "text-muted hover:bg-surface-2 hover:text-ink",
            )}
          >
            <Icon className="size-5" aria-hidden /> {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Mobile bottom bar: 4 destinations around a central "new invoice" button in the thumb zone. */
export function BottomNav() {
  const path = usePathname();
  const mobile = [items[0]!, items[1]!, null, items[2]!, items[4]!];
  return (
    <nav
      aria-label="App"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {mobile.map((item) => {
          if (!item) {
            return (
              <li key="new" className="flex justify-center">
                <Link
                  href="/invoices/new"
                  aria-label="New invoice"
                  className="-mt-5 grid size-14 place-items-center rounded-full bg-primary text-on-primary shadow-lg ring-4 ring-bg transition-transform active:scale-95"
                >
                  <Plus className="size-7" aria-hidden />
                </Link>
              </li>
            );
          }
          const { href, label, icon: Icon } = item;
          const active = isActive(path, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium", active ? "text-primary" : "text-subtle")}
              >
                <Icon className="size-[22px]" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
