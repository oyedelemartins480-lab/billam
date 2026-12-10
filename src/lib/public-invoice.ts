import "server-only";
import { cache } from "react";
import { createAnonClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { PublicInvoicePayload } from "@/lib/types";

const PUBLIC_ID = /^[2-9a-zA-Z]{12}$/;

/** Loads a sent invoice by its public id using only the customer-safe fields. */
export const getPublicInvoice = cache(async (publicId: string): Promise<PublicInvoicePayload | null> => {
  if (!PUBLIC_ID.test(publicId) || !isSupabaseConfigured()) return null;
  const supabase = createAnonClient();
  const { data, error } = await supabase.rpc("get_public_invoice", { p_public_id: publicId });
  if (error || !data) return null;
  return data as PublicInvoicePayload;
});

export const isPublicId = (s: string) => PUBLIC_ID.test(s);
