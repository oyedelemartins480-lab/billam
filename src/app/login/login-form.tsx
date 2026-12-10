"use client";

import { useActionState, useState } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { sendMagicLink, type LoginState } from "./actions";
import { Button, Field, Input } from "@/components/ui";
import { createClient } from "@/lib/supabase/browser";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(sendMagicLink, { status: "idle" });
  const [google, setGoogle] = useState(false);

  if (state.status === "sent") {
    return (
      <div className="animate-rise flex flex-col items-center text-center" role="status">
        <div className="grid size-14 place-items-center rounded-full bg-success-soft text-success">
          <MailCheck className="size-7" aria-hidden />
        </div>
        <h2 className="mt-4 text-xl font-semibold">Check your inbox</h2>
        <p className="mt-2 text-muted">
          We sent a sign-in link to <span className="font-semibold text-ink">{state.email}</span>. It expires in 1 hour.
        </p>
        <p className="mt-4 text-sm text-subtle">Can&apos;t find it? Check spam or promotions.</p>
      </div>
    );
  }

  async function withGoogle() {
    setGoogle(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) setGoogle(false);
  }

  return (
    <div className="flex flex-col gap-5">
      <Button type="button" variant="secondary" onClick={withGoogle} disabled={google} className="w-full">
        {google ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <GoogleIcon />}
        Continue with Google
      </Button>

      <div className="flex items-center gap-3 text-sm text-subtle" aria-hidden>
        <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
      </div>

      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <Field label="Email" htmlFor="email" error={state.status === "error" ? state.message : undefined}>
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="ada@yourbusiness.ng"
            required
            aria-invalid={state.status === "error"}
          />
        </Field>
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? (
            <>
              <Loader2 className="size-5 animate-spin" aria-hidden /> Sending link…
            </>
          ) : (
            "Email me a sign-in link"
          )}
        </Button>
      </form>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h6a5.1 5.1 0 0 1-2.2 3.4v2.8h3.6c2-1.9 3.2-4.7 3.2-8.2Z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.9A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10l3.7-2.9Z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4Z" />
    </svg>
  );
}
