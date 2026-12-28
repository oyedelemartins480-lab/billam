import { NextResponse } from "next/server";
import { createAnonClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, serverEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * Tells you whether the app is wired up, without revealing any secrets:
 * the database answers, and which optional integrations are switched on.
 */
export async function GET() {
  let database: "ok" | "not configured" | "error" = "not configured";
  if (isSupabaseConfigured()) {
    const { error } = await createAnonClient().rpc("get_public_invoice", { p_public_id: "healthcheck0" });
    database = error ? "error" : "ok";
  }
  const env = serverEnv();
  return NextResponse.json(
    {
      database,
      payments: env.paystackSecretKey ? (env.paystackSecretKey.startsWith("sk_live") ? "live" : "test") : "off",
      email: env.resendApiKey ? "on" : "off (sign-in emails still work through Supabase)",
      reminders: env.cronSecret ? "on" : "off",
    },
    { status: database === "error" ? 503 : 200, headers: { "Cache-Control": "no-store" } },
  );
}
