"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireBusiness } from "@/lib/data";
import { ClientSchema, ItemSchema, firstError } from "@/lib/schemas";
import { toKobo } from "@/lib/money";

export type CatalogState = { ok?: boolean; error?: string; savedAt?: number };

export async function saveClient(_prev: CatalogState, form: FormData): Promise<CatalogState> {
  const business = await requireBusiness();
  const parsed = ClientSchema.safeParse({
    id: form.get("id") || undefined,
    name: form.get("name"),
    email: String(form.get("email") ?? ""),
    phone: String(form.get("phone") ?? ""),
    address: String(form.get("address") ?? ""),
    tin: String(form.get("tin") ?? ""),
  });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { id, ...fields } = parsed.data;
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("clients").update(fields).eq("id", id)
    : await supabase.from("clients").insert({ ...fields, business_id: business.id });
  if (error) return { error: "We couldn't save this client" };
  revalidatePath("/clients");
  if (id) revalidatePath(`/clients/${id}`);
  return { ok: true, savedAt: Date.now() };
}

export async function deleteClient(id: string) {
  await requireBusiness();
  const supabase = await createClient();
  const { error } = await supabase.from("clients").delete().eq("id", id);
  if (error) return { ok: false as const, error: "We couldn't delete this client" };
  revalidatePath("/clients");
  return { ok: true as const };
}

export async function saveItem(_prev: CatalogState, form: FormData): Promise<CatalogState> {
  const business = await requireBusiness();
  const parsed = ItemSchema.safeParse({
    id: form.get("id") || undefined,
    name: form.get("name"),
    description: String(form.get("description") ?? ""),
    unit_price_kobo: toKobo(String(form.get("price") ?? "")),
    vat_applicable: form.get("vat_applicable") === "on",
  });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { id, ...fields } = parsed.data;
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("items").update(fields).eq("id", id)
    : await supabase.from("items").insert({ ...fields, business_id: business.id });
  if (error) return { error: "We couldn't save this item" };
  revalidatePath("/items");
  return { ok: true, savedAt: Date.now() };
}

export async function deleteItem(id: string) {
  await requireBusiness();
  const supabase = await createClient();
  const { error } = await supabase.from("items").delete().eq("id", id);
  if (error) return { ok: false as const, error: "We couldn't delete this item" };
  revalidatePath("/items");
  return { ok: true as const };
}
