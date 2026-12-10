"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { deleteClient, deleteItem, saveClient, saveItem, type CatalogState } from "@/app/actions/catalog";
import { formatMoney, fromKobo } from "@/lib/money";
import type { Client, Item } from "@/lib/types";

export function ClientForm({ client, onDone, startOpen = false }: { client?: Client; onDone?: () => void; startOpen?: boolean }) {
  const [state, action, pending] = useActionState<CatalogState, FormData>(saveClient, {});
  const [open, setOpen] = useState(startOpen || Boolean(client));
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      if (!client) ref.current?.reset();
      onDone?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.savedAt]);

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        <Plus className="size-5" aria-hidden /> Add client
      </Button>
    );
  }

  return (
    <form ref={ref} action={action} className="animate-rise flex flex-col gap-4">
      {client && <input type="hidden" name="id" value={client.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="c-name" error={state.error}>
          <Input id="c-name" name="name" defaultValue={client?.name} required autoComplete="off" placeholder="Chioma Okafor" />
        </Field>
        <Field label="Email" htmlFor="c-email" optional>
          <Input id="c-email" name="email" type="email" inputMode="email" defaultValue={client?.email ?? ""} placeholder="chioma@example.com" />
        </Field>
        <Field label="Phone / WhatsApp" htmlFor="c-phone" optional>
          <Input id="c-phone" name="phone" type="tel" inputMode="tel" defaultValue={client?.phone ?? ""} placeholder="0803 123 4567" />
        </Field>
        <Field label="TIN" htmlFor="c-tin" optional hint="For corporate clients">
          <Input id="c-tin" name="tin" defaultValue={client?.tin ?? ""} />
        </Field>
      </div>
      <Field label="Address" htmlFor="c-address" optional>
        <Textarea id="c-address" name="address" rows={2} defaultValue={client?.address ?? ""} />
      </Field>
      <div className="flex gap-2">
        {!client && (
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} {client ? "Save changes" : "Save client"}
        </Button>
        {state.ok && client && (
          <p className="self-center text-sm font-medium text-success" role="status">
            Saved
          </p>
        )}
      </div>
    </form>
  );
}

export function DeleteClientButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  return confirm ? (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted">Their invoices stay, without a client.</span>
      <Button
        variant="danger"
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await deleteClient(id);
            if (r.ok) router.push("/clients");
          })
        }
      >
        {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Delete
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setConfirm(false)}>
        Cancel
      </Button>
    </div>
  ) : (
    <Button variant="ghost" size="sm" className="text-danger" onClick={() => setConfirm(true)}>
      <Trash2 className="size-4" aria-hidden /> Delete client
    </Button>
  );
}

export function ItemRow({ item }: { item: Item }) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  if (editing) {
    return (
      <li className="p-4">
        <ItemForm item={item} onDone={() => setEditing(false)} />
      </li>
    );
  }
  return (
    <li className="flex items-center gap-3 p-4">
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{item.name}</p>
        {item.description && <p className="truncate text-sm text-muted">{item.description}</p>}
      </div>
      <p className="tabular font-semibold">{formatMoney(Number(item.unit_price_kobo))}</p>
      {item.vat_applicable && <span className="hidden rounded-full bg-surface-2 px-2 py-0.5 text-xs font-medium text-muted sm:inline">VAT</span>}
      <button type="button" onClick={() => setEditing(true)} className="grid size-10 place-items-center rounded-md text-subtle hover:bg-surface-2 hover:text-ink" aria-label={`Edit ${item.name}`}>
        <Pencil className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => void (await deleteItem(item.id)))}
        className="grid size-10 place-items-center rounded-md text-subtle hover:bg-danger-soft hover:text-danger"
        aria-label={`Delete ${item.name}`}
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
      </button>
    </li>
  );
}

export function ItemForm({ item, onDone }: { item?: Item; onDone?: () => void }) {
  const [state, action, pending] = useActionState<CatalogState, FormData>(saveItem, {});
  const [open, setOpen] = useState(Boolean(item));
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      if (!item) ref.current?.reset();
      onDone?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.savedAt]);

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        <Plus className="size-5" aria-hidden /> Add item
      </Button>
    );
  }

  const idp = item?.id ?? "new";
  return (
    <form ref={ref} action={action} className="animate-rise flex flex-col gap-4">
      {item && <input type="hidden" name="id" value={item.id} />}
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <Field label="Name" htmlFor={`i-name-${idp}`} error={state.error}>
          <Input id={`i-name-${idp}`} name="name" defaultValue={item?.name} required placeholder="Logo design" autoComplete="off" />
        </Field>
        <Field label="Price (₦)" htmlFor={`i-price-${idp}`}>
          <Input id={`i-price-${idp}`} name="price" inputMode="decimal" defaultValue={item ? fromKobo(Number(item.unit_price_kobo)) : ""} placeholder="25000" className="tabular" required />
        </Field>
      </div>
      <Field label="Description" htmlFor={`i-desc-${idp}`} optional>
        <Input id={`i-desc-${idp}`} name="description" defaultValue={item?.description ?? ""} />
      </Field>
      <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" name="vat_applicable" defaultChecked={item?.vat_applicable ?? true} className="size-5 accent-[var(--primary)]" />
        VAT applies to this item
      </label>
      <div className="flex gap-2">
        <Button type="button" variant="ghost" onClick={() => (item ? onDone?.() : setOpen(false))}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} {item ? "Save" : "Save item"}
        </Button>
      </div>
    </form>
  );
}
