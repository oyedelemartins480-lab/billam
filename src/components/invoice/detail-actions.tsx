"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Ban, Copy, Loader2, MessageCircle, Undo2 } from "lucide-react";
import { Button, Field, Input, Select, buttonClass } from "@/components/ui";
import { CopyButton } from "@/components/copy-button";
import { duplicateInvoice, recordPayment, undoPayment, voidInvoice, type FormState } from "@/app/actions/invoices";
import { fromKobo } from "@/lib/money";
import { todayISO, toWhatsAppNumber } from "@/lib/format";

export function ShareBar({ publicId, number, clientName, clientPhone, businessName, amountLabel }: {
  publicId: string;
  number: string;
  clientName: string | null;
  clientPhone: string | null;
  businessName: string;
  amountLabel: string;
}) {
  const [origin, setOrigin] = useState("");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- window is only available after mount
  useEffect(() => setOrigin(window.location.origin), []);
  const link = `${origin}/i/${publicId}`;
  const text = `Hi${clientName ? " " + clientName.split(" ")[0] : ""}, here's invoice ${number} from ${businessName} for ${amountLabel}. View and pay here: ${link}`;
  const wa = `https://wa.me/${toWhatsAppNumber(clientPhone) ?? ""}?text=${encodeURIComponent(text)}`;
  return (
    <div className="flex flex-wrap gap-2">
      <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "md", "bg-[#1DA851] hover:bg-[#178f45]")}>
        <MessageCircle className="size-4" aria-hidden /> WhatsApp
      </a>
      <CopyButton value={link} label="Copy link" className="min-h-12 px-4" />
    </div>
  );
}

export function RecordPaymentForm({ invoiceId, balanceKobo }: { invoiceId: string; balanceKobo: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(recordPayment, {});
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- close the form after a successful save
      setOpen(false);
      formRef.current?.reset();
    }
  }, [state]);

  if (!open) {
    return (
      <div className="flex flex-col gap-2">
        <Button type="button" variant="secondary" className="w-full" onClick={() => setOpen(true)}>
          Record a payment
        </Button>
        {state.ok && state.message && (
          <p className="animate-rise text-center text-sm font-medium text-success" role="status">
            {state.message}
          </p>
        )}
      </div>
    );
  }

  return (
    <form ref={formRef} action={action} className="animate-rise flex flex-col gap-4 rounded-md border border-border p-4">
      <p className="font-semibold">Record a payment</p>
      <input type="hidden" name="invoiceId" value={invoiceId} />
      <Field label="Amount (₦)" htmlFor="amount" hint="Defaults to the full balance">
        <Input id="amount" name="amount" inputMode="decimal" defaultValue={fromKobo(balanceKobo)} className="tabular" required />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Method" htmlFor="method">
          <Select id="method" name="method" defaultValue="transfer">
            <option value="transfer">Bank transfer</option>
            <option value="cash">Cash</option>
            <option value="pos">POS</option>
            <option value="other">Other</option>
          </Select>
        </Field>
        <Field label="Date" htmlFor="paidAt">
          <Input id="paidAt" name="paidAt" type="date" defaultValue={todayISO()} max={todayISO()} required />
        </Field>
      </div>
      <Field label="Note" htmlFor="note" optional>
        <Input id="note" name="note" placeholder="e.g. Transfer ref 0012" />
      </Field>
      {state.error && (
        <p className="text-sm text-danger" role="alert">
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending} className="flex-1">
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null} Save payment
        </Button>
      </div>
    </form>
  );
}

export function UndoPaymentButton({ paymentId, invoiceId }: { paymentId: string; invoiceId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await undoPayment(paymentId, invoiceId);
            if (!r.ok) setError(r.error);
          })
        }
        className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs font-semibold text-muted hover:bg-surface-2 hover:text-ink"
      >
        {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Undo2 className="size-3.5" aria-hidden />} Undo
      </button>
      {error && <span className="text-xs text-danger">{error}</span>}
    </>
  );
}

export function DuplicateButton({ invoiceId }: { invoiceId: string }) {
  const [pending, start] = useTransition();
  return (
    <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => start(() => duplicateInvoice(invoiceId))}>
      {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Copy className="size-4" aria-hidden />} Duplicate
    </Button>
  );
}

/** Voiding can't be undone, so it asks first. */
export function VoidButton({ invoiceId, isDraft }: { invoiceId: string; isDraft: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const verb = isDraft ? "Delete draft" : "Void invoice";
  return (
    <>
      <Button type="button" variant="ghost" size="sm" className="text-danger hover:bg-danger-soft" onClick={() => dialog.current?.showModal()}>
        <Ban className="size-4" aria-hidden /> {verb}
      </Button>
      <dialog ref={dialog} className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl bg-surface p-6 text-ink shadow-lg backdrop:bg-slate-950/50" aria-labelledby="void-title">
        <h2 id="void-title" className="text-lg font-bold">
          {verb}?
        </h2>
        <p className="mt-2 text-muted">
          {isDraft
            ? "This draft will be deleted. This can't be undone."
            : "The customer's link will show it as cancelled and reminders stop. The invoice number stays used. This can't be undone."}
        </p>
        {error && (
          <p className="mt-3 text-sm text-danger" role="alert">
            {error}
          </p>
        )}
        <div className="mt-6 flex gap-2">
          <Button type="button" variant="secondary" className="flex-1" onClick={() => dialog.current?.close()}>
            Keep it
          </Button>
          <Button
            type="button"
            className="flex-1 bg-danger text-white hover:bg-danger/90"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await voidInvoice(invoiceId);
                if (r && !r.ok) setError(r.error);
                else dialog.current?.close();
              })
            }
          >
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null} {verb}
          </Button>
        </div>
      </dialog>
    </>
  );
}
