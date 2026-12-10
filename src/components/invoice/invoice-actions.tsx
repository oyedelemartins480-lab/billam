"use client";

import { useState, useTransition } from "react";
import { BellRing, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui";
import { sendReminderNow } from "@/app/actions/invoices";

/** One-tap "send reminder" with honest feedback. */
export function RemindButton({ invoiceId, size = "sm", label = "Remind" }: { invoiceId: string; size?: "sm" | "md"; label?: string }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<"sent" | string | null>(null);

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        variant="secondary"
        size={size}
        disabled={pending || result === "sent"}
        onClick={() =>
          start(async () => {
            const r = await sendReminderNow(invoiceId);
            setResult(r.ok ? "sent" : r.error);
          })
        }
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : result === "sent" ? <Check className="size-4 text-success" aria-hidden /> : <BellRing className="size-4" aria-hidden />}
        {result === "sent" ? "Reminded" : label}
      </Button>
      {result && result !== "sent" && (
        <p className="max-w-56 text-right text-xs text-danger" role="alert">
          {result}
        </p>
      )}
    </div>
  );
}
