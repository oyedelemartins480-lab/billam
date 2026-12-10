"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { env, isSupabaseConfigured } from "@/lib/env";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export type LoginState = { status: "idle" | "sent" | "error"; message?: string; email?: string };

const safeNext = (next: string | null) => (next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");

export async function sendMagicLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  const parsed = z.email().safeParse(String(form.get("email") ?? "").trim().toLowerCase());
  if (!parsed.success) return { status: "error", message: "Enter a valid email address, like ada@example.com." };
  if (!isSupabaseConfigured()) return { status: "error", message: "Sign-in isn't configured yet. Add your Supabase keys." };

  const h = await headers();
  if (!rateLimit(`login:${clientIp(h)}`, 5, 10 * 60_000)) {
    return { status: "error", message: "Too many sign-in attempts. Please wait a few minutes." };
  }

  const next = safeNext(String(form.get("next") ?? ""));
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: { emailRedirectTo: `${env.appUrl}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) return { status: "error", message: "We couldn't send the link. Please try again in a moment." };
  return { status: "sent", email: parsed.data };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
