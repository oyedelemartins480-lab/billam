"use client";

import { Loader2, Lock } from "lucide-react";
import { useState } from "react";
import { Button, Input } from "@/components/ui";

/**
 * Starts a Paystack checkout for the outstanding balance. The amount is
 * decided by the server from the database, never by this form.
 */
export function PayPanel({
  publicId,
  amountLabel,
  defaultEmail,
  demo,
}: {
  publicId: string;
  amountLabel: string;
  defaultEmail?: string | null;
  demo?: boolean;
}) {
  const [email, setEmail] = useState(defaultEmail ?? "");
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState("");

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (demo) {
      setState("error");
      setError("This is a sample invoice, so payments are switched off.");
      return;
    }
    setState("loading");
    setError("");
    try {
      const res = await fetch(`/api/pay/${publicId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error ?? "We couldn't start the payment.");
      window.location.assign(data.url);
    } catch (err) {
      setState("error");
      setError(err instanceof Error ? err.message : "We couldn't start the payment.");
    }
  }

  return (
    <form onSubmit={pay} className="flex flex-col gap-3" noValidate={false}>
      <label htmlFor="payer-email" className="text-sm font-medium">
        Email for your receipt
      </label>
      <Input
        id="payer-email"
        type="email"
        inputMode="email"
        autoComplete="email"
        required
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <Button type="submit" size="lg" disabled={state === "loading"} className="w-full">
        {state === "loading" ? (
          <>
            <Loader2 className="size-5 animate-spin" aria-hidden /> Opening secure checkout…
          </>
        ) : (
          <>Pay {amountLabel}</>
        )}
      </Button>
      {state === "error" && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <p className="flex items-center justify-center gap-1.5 text-xs text-subtle">
        <Lock className="size-3.5" aria-hidden /> Secured by Paystack · Card, transfer or USSD
      </p>
    </form>
  );
}
