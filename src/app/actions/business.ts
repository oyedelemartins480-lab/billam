"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getBusiness, getUser } from "@/lib/data";
import { BusinessSchema, firstError } from "@/lib/schemas";
import type { TemplateId } from "@/lib/templates";
import { safeNext } from "@/lib/safe-next";

export type ActionState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> };

const LOGO_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" };

function formToBusiness(form: FormData) {
  const str = (k: string) => (form.has(k) ? String(form.get(k) ?? "") : undefined);
  return {
    name: str("name"),
    email: str("email"),
    phone: str("phone"),
    address: str("address"),
    rc_number: str("rc_number"),
    tin: str("tin"),
    brand_color: str("brand_color") || undefined,
    vat_registered: form.has("vat_registered_present") ? form.get("vat_registered") === "on" : undefined,
    vat_mode: (str("vat_mode") || undefined) as "off" | "exclusive" | "inclusive" | undefined,
    bank_name: str("bank_name"),
    account_number: str("account_number"),
    account_name: str("account_name"),
    invoice_prefix: str("invoice_prefix") || undefined,
    default_due_days: str("default_due_days") || undefined,
    default_template: (str("default_template") || undefined) as TemplateId | undefined,
    default_notes: str("default_notes"),
    reminders_enabled: form.has("reminders_enabled_present") ? form.get("reminders_enabled") === "on" : undefined,
  };
}

async function uploadLogo(businessId: string, file: File): Promise<string | { error: string }> {
  const ext = LOGO_TYPES[file.type];
  if (!ext) return { error: "Logos must be PNG, JPG, WebP or SVG" };
  if (file.size > 1024 * 1024) return { error: "Logos must be under 1 MB" };
  const supabase = await createClient();
  const path = `${businessId}/logo-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("logos").upload(path, file, { contentType: file.type, upsert: true });
  if (error) return { error: "We couldn't upload your logo. Try a smaller image." };
  return supabase.storage.from("logos").getPublicUrl(path).data.publicUrl;
}

/** Creates the business during onboarding. */
export async function createBusiness(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await getUser();
  if (!user) redirect("/login");
  if (await getBusiness()) redirect("/dashboard");

  const parsed = BusinessSchema.safeParse(formToBusiness(form));
  if (!parsed.success) return { error: firstError(parsed.error) };

  const supabase = await createClient();
  const { data: biz, error } = await supabase
    .from("businesses")
    .insert({ ...parsed.data, owner_id: user.id, email: parsed.data.email ?? user.email ?? null })
    .select("id")
    .single();
  if (error || !biz) return { error: "We couldn't save your business. Please try again." };

  const logo = form.get("logo");
  if (logo instanceof File && logo.size > 0) {
    const url = await uploadLogo(biz.id, logo);
    if (typeof url === "string") await supabase.from("businesses").update({ logo_url: url }).eq("id", biz.id);
  }

  const next = String(form.get("next") ?? "");
  redirect(safeNext(next, "/invoices/new?welcome=1"));
}

/** Saves settings. Only the fields present in the form are validated and changed. */
export async function updateBusiness(_prev: ActionState, form: FormData): Promise<ActionState> {
  const business = await getBusiness();
  if (!business) redirect("/onboarding");

  const merged = { ...business, ...stripUndefined(formToBusiness(form)) };
  const parsed = BusinessSchema.safeParse(merged);
  if (!parsed.success) return { error: firstError(parsed.error) };

  const supabase = await createClient();
  const update: Record<string, unknown> = { ...parsed.data };

  const logo = form.get("logo");
  if (logo instanceof File && logo.size > 0) {
    const url = await uploadLogo(business.id, logo);
    if (typeof url !== "string") return { error: url.error };
    update.logo_url = url;
  }
  if (form.get("remove_logo") === "on") update.logo_url = null;

  const { error } = await supabase.from("businesses").update(update).eq("id", business.id);
  if (error) return { error: "We couldn't save your changes. Please try again." };

  revalidatePath("/", "layout");
  return { ok: true };
}

function stripUndefined<T extends Record<string, unknown>>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/** Permanently deletes the user, their business and all its data. */
export async function deleteAccount(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await getUser();
  if (!user) redirect("/login");
  if (String(form.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") {
    return { error: 'Type DELETE to confirm' };
  }
  const { createAdminClient } = await import("@/lib/supabase/server");
  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return { error: "Account deletion needs the server's service key. Contact support." };
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { error: "We couldn't delete your account. Please try again." };
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/?deleted=1");
}
