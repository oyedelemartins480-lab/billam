"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Download, Loader2, Mail, MessageCircle, X } from "lucide-react";
import { Button, buttonClass } from "@/components/ui";
import { CopyButton } from "@/components/copy-button";
import { sendInvoice, type SendResult } from "@/app/actions/invoices";
import { toWhatsAppNumber } from "@/lib/format";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Saves pending edits and returns the invoice id, or an error message. */
  prepare: () => Promise<{ id: string } | { error: string }>;
  clientEmail: string | null;
  clientName: string | null;
  totalLabel: string;
  businessName: string;
  onSent?: (invoiceId: string) => void;
};

/** Confirm-and-send sheet. After sending it becomes the share screen. */
export function SendSheet({ open, onClose, prepare, clientEmail, clientName, totalLabel, businessName, onSent }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [emailClient, setEmailClient] = useState(true);
  const [state, setState] = useState<"confirm" | "sending" | "done">("confirm");
  const [error, setError] = useState("");
  const [result, setResult] = useState<Extract<SendResult, { ok: true }> | null>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  async function send() {
    setState("sending");
    setError("");
    const prepared = await prepare();
    if ("error" in prepared) {
      setError(prepared.error);
      setState("confirm");
      return;
    }
    const res = await sendInvoice(prepared.id, emailClient && Boolean(clientEmail));
    if (!res.ok) {
      setError(res.error);
      setState("confirm");
      return;
    }
    setResult(res);
    setState("done");
    onSent?.(prepared.id);
  }

  const link = result ? `${window.location.origin}/i/${result.publicId}` : "";
  const waText = result
    ? `Hi${result.clientName ? " " + result.clientName.split(" ")[0] : ""}, here's invoice ${result.number} from ${businessName} for ${totalLabel}. You can view and pay here: ${link}`
    : "";
  const waNumber = toWhatsAppNumber(result?.clientPhone);
  const waHref = `https://wa.me/${waNumber ?? ""}?text=${encodeURIComponent(waText)}`;

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onCancel={(e) => state === "sending" && e.preventDefault()}
      className="m-auto mb-0 w-full max-w-lg rounded-t-xl bg-surface p-0 text-ink shadow-lg backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm sm:mb-auto sm:rounded-xl"
      aria-labelledby="send-title"
    >
      <div className="p-6">
        {state !== "done" ? (
          <>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="send-title" className="text-xl font-bold">
                  Send this invoice?
                </h2>
                <p className="mt-1 text-muted">
                  {totalLabel}
                  {clientName ? ` to ${clientName}` : ""}. Once sent, it&apos;s locked and gets its invoice number.
                </p>
              </div>
              <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-md text-subtle hover:bg-surface-2" aria-label="Close">
                <X className="size-5" aria-hidden />
              </button>
            </div>

            <label className={`mt-5 flex min-h-14 items-center gap-3 rounded-md border border-border px-4 ${clientEmail ? "cursor-pointer" : "opacity-60"}`}>
              <input
                type="checkbox"
                className="size-5 accent-[var(--primary)]"
                checked={emailClient && Boolean(clientEmail)}
                disabled={!clientEmail}
                onChange={(e) => setEmailClient(e.target.checked)}
              />
              <Mail className="size-5 text-subtle" aria-hidden />
              <span className="text-sm">
                {clientEmail ? (
                  <>
                    Email it to <span className="font-semibold">{clientEmail}</span>
                  </>
                ) : (
                  "Add a client email to send it by email. You can still share the link."
                )}
              </span>
            </label>

            {error && (
              <p className="mt-4 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
                {error}
              </p>
            )}

            <Button type="button" size="lg" className="mt-6 w-full" onClick={send} disabled={state === "sending"}>
              {state === "sending" ? (
                <>
                  <Loader2 className="size-5 animate-spin" aria-hidden /> Sending…
                </>
              ) : (
                "Send invoice"
              )}
            </Button>
          </>
        ) : (
          result && (
            <div className="flex flex-col items-center text-center">
              <CheckCircle2 className="animate-pop size-16 text-success" aria-hidden />
              <h2 id="send-title" className="mt-3 text-2xl font-bold">
                {result.number} is out
              </h2>
              <p className="mt-1 text-muted">
                {result.emailed ? "We emailed it to your client. " : ""}Share the link so they can view and pay.
              </p>

              <div className="mt-6 flex w-full flex-col gap-3">
                <a href={waHref} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "lg", "w-full bg-[#1DA851] hover:bg-[#178f45]")}>
                  <MessageCircle className="size-5" aria-hidden /> Share on WhatsApp
                </a>
                <div className="flex items-center gap-2 rounded-md border border-border bg-surface-2 p-1.5 pl-3">
                  <span className="min-w-0 flex-1 truncate text-left font-mono text-sm text-muted">{link}</span>
                  <CopyButton value={link} label="Copy link" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <a href={`/api/invoices/${result.publicId}/pdf`} target="_blank" rel="noopener" className={buttonClass("secondary", "md")}>
                    <Download className="size-4" aria-hidden /> PDF
                  </a>
                  <Link href={`/i/${result.publicId}`} target="_blank" className={buttonClass("secondary", "md")}>
                    Customer view
                  </Link>
                </div>
              </div>
            </div>
          )
        )}
      </div>
    </dialog>
  );
}
