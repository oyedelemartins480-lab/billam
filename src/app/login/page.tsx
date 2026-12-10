import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";
import { Card, Logo } from "@/components/ui";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  const sending = safeNext.startsWith("/invoices/new");

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 flex justify-center" aria-label="Billam home">
          <Logo />
        </Link>
        <Card className="p-6 sm:p-8">
          <h1 className="text-2xl font-bold">{sending ? "Sign in to send" : "Welcome back"}</h1>
          <p className="mt-1 mb-6 text-muted">
            {sending ? "Your invoice is saved. Sign in and you'll land right back on it." : "No password needed. We'll email you a link."}
          </p>
          {error && (
            <p className="mb-4 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
              That sign-in link has expired or was already used. Request a new one below.
            </p>
          )}
          <LoginForm next={safeNext} />
        </Card>
        <p className="mt-6 text-center text-sm text-subtle">New here? The same link creates your account.</p>
      </div>
    </main>
  );
}
