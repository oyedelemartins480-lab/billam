import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Completes magic-link and Google sign-in, then routes new users to onboarding. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const nextParam = url.searchParams.get("next") ?? "/dashboard";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/dashboard";

  if (!code) return NextResponse.redirect(new URL("/login?error=missing_code", url.origin));

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(new URL("/login?error=expired", url.origin));

  const { data: business } = await supabase.from("businesses").select("id").eq("owner_id", data.user.id).maybeSingle();
  const destination = business ? next : `/onboarding?next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(new URL(destination, url.origin));
}
