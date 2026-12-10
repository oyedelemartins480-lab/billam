import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Business } from "@/lib/types";

/** The signed-in user, or null. Deduplicated per request. */
export const getUser = cache(async () => {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export const getBusiness = cache(async (): Promise<Business | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("businesses").select("*").eq("owner_id", user.id).maybeSingle();
  return (data as Business | null) ?? null;
});

/** For app pages: a signed-in user with a business, or a redirect. */
export async function requireBusiness(): Promise<Business> {
  const user = await getUser();
  if (!user) redirect("/login");
  const business = await getBusiness();
  if (!business) redirect("/onboarding");
  return business;
}
