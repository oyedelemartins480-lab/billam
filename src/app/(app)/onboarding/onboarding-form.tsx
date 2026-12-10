"use client";

import { useActionState, useRef, useState } from "react";
import { ArrowLeft, Check, ImagePlus, Loader2 } from "lucide-react";
import { createBusiness, type ActionState } from "@/app/actions/business";
import { Button, Field, Input, cx } from "@/components/ui";
import { BRAND_PRESETS, dominantColor } from "@/lib/color";

const STEPS = ["Your business", "Your brand", "Getting paid"] as const;

export function OnboardingForm({ next, email }: { next: string; email: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createBusiness, {});
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState("");
  const [color, setColor] = useState(BRAND_PRESETS[0]!);
  const [logo, setLogo] = useState<string | null>(null);
  const [logoError, setLogoError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  function goNext() {
    if (step === 0 && !name.trim()) {
      setNameError("Enter your business name");
      return;
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  async function onLogo(file: File | undefined) {
    setLogoError("");
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setLogoError("That image is over 1 MB. Try a smaller one.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setLogo(URL.createObjectURL(file));
    const picked = await dominantColor(file);
    if (picked) setColor(picked);
  }

  return (
    <form action={action} className="flex flex-col gap-6">
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="brand_color" value={color} />

      <ol className="flex gap-2" aria-label="Progress">
        {STEPS.map((label, i) => (
          <li key={label} className="flex-1">
            <div className={cx("h-1.5 rounded-full transition-colors duration-300", i <= step ? "bg-primary" : "bg-border")} />
            <p className={cx("mt-2 text-xs font-medium", i === step ? "text-ink" : "text-subtle")}>
              <span className="sr-only">Step {i + 1} of 3: </span>
              {label}
            </p>
          </li>
        ))}
      </ol>

      <div hidden={step !== 0} className="flex flex-col gap-5">
        <div>
          <h1 className="text-2xl font-bold">Let&apos;s set up your business</h1>
          <p className="mt-1 text-muted">This is what appears at the top of every invoice.</p>
        </div>
        <Field label="Business name" htmlFor="name" error={nameError}>
          <Input
            id="name"
            name="name"
            autoComplete="organization"
            placeholder="Adaeze Events"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setNameError("");
            }}
            aria-invalid={Boolean(nameError)}
            autoFocus
          />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Business email" htmlFor="email" optional>
            <Input id="email" name="email" type="email" inputMode="email" defaultValue={email} autoComplete="email" />
          </Field>
          <Field label="Phone" htmlFor="phone" optional>
            <Input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0803 123 4567" />
          </Field>
        </div>
      </div>

      <div hidden={step !== 1} className="flex flex-col gap-5">
        <div>
          <h1 className="text-2xl font-bold">Make it yours</h1>
          <p className="mt-1 text-muted">Add your logo and we&apos;ll match your invoice colour to it.</p>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium">
            Logo <span className="font-normal text-subtle">(optional)</span>
          </p>
          <label
            htmlFor="logo"
            className="flex cursor-pointer items-center gap-4 rounded-lg border border-dashed border-border p-4 transition-colors hover:border-primary hover:bg-primary-soft/40"
          >
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="Your logo" className="size-16 rounded-md object-contain" />
            ) : (
              <span className="grid size-16 place-items-center rounded-md bg-surface-2 text-subtle">
                <ImagePlus className="size-7" aria-hidden />
              </span>
            )}
            <span>
              <span className="font-semibold text-primary">{logo ? "Change logo" : "Upload logo"}</span>
              <span className="block text-sm text-subtle">PNG, JPG, WebP or SVG, up to 1 MB</span>
            </span>
          </label>
          <input
            ref={fileRef}
            id="logo"
            name="logo"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="sr-only"
            onChange={(e) => onLogo(e.target.files?.[0])}
          />
          {logoError && (
            <p className="mt-1.5 text-sm text-danger" role="alert">
              {logoError}
            </p>
          )}
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Brand colour</legend>
          <div className="flex flex-wrap items-center gap-2.5">
            {BRAND_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Use colour ${c}`}
                aria-pressed={color === c}
                className="grid size-11 place-items-center rounded-full ring-offset-2 ring-offset-surface transition-transform active:scale-95 aria-pressed:ring-2 aria-pressed:ring-ink"
                style={{ background: c }}
              >
                {color === c && <Check className="size-5 text-white" aria-hidden />}
              </button>
            ))}
            <label className="relative grid size-11 cursor-pointer place-items-center rounded-full border border-border text-xs font-semibold text-muted" title="Custom colour">
              <span aria-hidden>+</span>
              <span className="sr-only">Custom colour</span>
              <input type="color" value={color} onChange={(e) => setColor(e.target.value.toUpperCase())} className="absolute inset-0 cursor-pointer opacity-0" />
            </label>
          </div>
        </fieldset>
        <div className="flex items-center gap-3 rounded-lg border border-border p-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-md text-lg font-bold text-white" style={{ background: color }}>
            {name.trim().slice(0, 1).toUpperCase() || "B"}
          </span>
          <div>
            <p className="font-semibold">{name || "Your business"}</p>
            <p className="text-sm text-subtle">Preview of your invoice header</p>
          </div>
        </div>
      </div>

      <div hidden={step !== 2} className="flex flex-col gap-5">
        <div>
          <h1 className="text-2xl font-bold">Where should customers pay?</h1>
          <p className="mt-1 text-muted">Shown on every invoice so customers can transfer to you directly. You can skip this for now.</p>
        </div>
        <Field label="Bank" htmlFor="bank_name" optional>
          <Input id="bank_name" name="bank_name" placeholder="GTBank" autoComplete="off" />
        </Field>
        <Field label="Account number" htmlFor="account_number" optional hint="10 digits">
          <Input id="account_number" name="account_number" inputMode="numeric" maxLength={10} pattern="[0-9]{10}" placeholder="0123456789" autoComplete="off" />
        </Field>
        <Field label="Account name" htmlFor="account_name" optional>
          <Input id="account_name" name="account_name" placeholder="Adaeze Events Ltd" autoComplete="off" />
        </Field>
        {state.error && (
          <p className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
            {state.error}
          </p>
        )}
      </div>

      <div className="flex items-center gap-3">
        {step > 0 && (
          <Button type="button" variant="ghost" onClick={() => setStep((s) => s - 1)} aria-label="Back">
            <ArrowLeft className="size-5" aria-hidden />
          </Button>
        )}
        {step < 2 ? (
          <>
            <Button type="button" onClick={goNext} className="flex-1">
              Continue
            </Button>
            {step === 1 && (
              <Button type="button" variant="ghost" onClick={goNext}>
                Skip
              </Button>
            )}
          </>
        ) : (
          <Button type="submit" disabled={pending} className="flex-1">
            {pending ? (
              <>
                <Loader2 className="size-5 animate-spin" aria-hidden /> Setting up…
              </>
            ) : (
              "Finish and create an invoice"
            )}
          </Button>
        )}
      </div>
    </form>
  );
}
