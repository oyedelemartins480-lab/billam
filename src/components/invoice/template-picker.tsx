"use client";

import { Check } from "lucide-react";
import type { CSSProperties } from "react";
import { cx } from "@/components/ui";
import { TEMPLATES, type TemplateId } from "@/lib/templates";

/**
 * Visual template chooser: a row of small sketches you can tap, rather than a
 * dropdown of names. Works as a radio group (arrow keys move between them).
 * Pass `name` to submit it inside a form.
 */
export function TemplatePicker({
  value,
  onChange,
  brand,
  name,
  label = "Template",
}: {
  value: TemplateId;
  onChange: (t: TemplateId) => void;
  brand: string;
  name?: string;
  label?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div role="radiogroup" className="-mx-1 flex snap-x gap-2.5 overflow-x-auto px-1 pt-1 pb-2" style={{ "--brand": brand } as CSSProperties}>
        {TEMPLATES.map((t) => {
          const active = t.id === value;
          return (
            <label key={t.id} className="shrink-0 snap-start cursor-pointer">
              <input type="radio" name={name ?? "template-picker"} value={t.id} checked={active} onChange={() => onChange(t.id)} className="peer sr-only" />
              <span
                className={cx(
                  "relative block w-[92px] rounded-md border bg-white p-1.5 transition-[border-color,box-shadow] duration-150 peer-focus-visible:ring-4 peer-focus-visible:ring-primary/25",
                  active ? "border-primary ring-2 ring-primary" : "border-border hover:border-subtle",
                )}
              >
                <Sketch id={t.id} />
                {active && (
                  <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-primary text-on-primary shadow-sm">
                    <Check className="size-3" strokeWidth={3} aria-hidden />
                  </span>
                )}
              </span>
              <span className={cx("mt-1 block text-center text-xs font-semibold", active ? "text-primary" : "text-muted")}>{t.name}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** A tiny drawing of each template's layout, in the business's colour. */
function Sketch({ id }: { id: TemplateId }) {
  const line = (w: string, extra = "") => <span className={cx("block h-[3px] rounded-full bg-slate-200", w, extra)} />;
  const rows = (
    <span className="mt-1.5 block space-y-[3px]">
      {line("w-full")}
      {line("w-full")}
      {line("w-2/3")}
    </span>
  );
  const total = <span className="mt-1.5 ml-auto block h-[4px] w-1/3 rounded-full bg-slate-700" />;
  const box = "block aspect-[3/4] overflow-hidden rounded-[3px] bg-white";

  switch (id) {
    case "bold":
      return (
        <span className={box}>
          <span className="block h-[38%] bg-[var(--brand)] p-1.5">
            <span className="block h-[5px] w-1/2 rounded-full bg-white/80" />
            <span className="mt-2 block h-[6px] w-2/3 rounded-full bg-white" />
          </span>
          <span className="block p-1.5">
            {rows}
            {total}
          </span>
        </span>
      );
    case "classic":
      return (
        <span className={cx(box, "p-1.5")}>
          <span className="mx-auto block size-3 rounded-sm bg-[var(--brand)]" />
          <span className="mx-auto mt-1 block h-[4px] w-1/2 rounded-full bg-[var(--brand)]/70" />
          <span className="mt-1.5 block border border-slate-300">
            <span className="block h-[5px] border-b border-slate-300 bg-slate-100" />
            <span className="block h-[5px] border-b border-slate-300" />
            <span className="block h-[5px]" />
          </span>
          {total}
        </span>
      );
    case "modern":
      return (
        <span className={cx(box, "flex")}>
          <span className="block w-[38%] bg-[color-mix(in_srgb,var(--brand)_14%,white)] p-1">
            <span className="block size-2.5 rounded-sm bg-[var(--brand)]" />
            <span className="mt-1.5 block space-y-[3px]">
              {line("w-full", "bg-slate-300")}
              {line("w-2/3", "bg-slate-300")}
            </span>
          </span>
          <span className="block flex-1 p-1.5">
            <span className="block h-[5px] w-2/3 rounded-full bg-[var(--brand)]" />
            {rows}
            {total}
          </span>
        </span>
      );
    case "minimal":
      return (
        <span className={cx(box, "p-2")}>
          {line("w-1/3")}
          <span className="mt-3 flex items-center gap-1">
            <span className="size-1.5 rounded-full bg-[var(--brand)]" />
            <span className="block h-[6px] w-1/2 rounded-full bg-slate-800" />
          </span>
          <span className="mt-2.5 block space-y-[5px]">
            {line("w-full", "bg-slate-100")}
            {line("w-full", "bg-slate-100")}
          </span>
          {total}
        </span>
      );
    case "elegant":
      return (
        <span className={cx(box, "p-1.5 text-center")}>
          <span className="mx-auto block size-2.5 rounded-full bg-[var(--brand)]" />
          <span className="mx-auto mt-1 block h-[4px] w-2/3 rounded-full bg-slate-700" />
          <span className="mx-auto mt-1.5 block h-[3px] w-3/4 border-y border-[var(--brand)]" />
          <span className="mt-2 block space-y-[4px]">
            {line("w-full", "bg-slate-100")}
            {line("w-full", "bg-slate-100")}
          </span>
          {total}
        </span>
      );
    case "corporate":
      return (
        <span className={cx(box, "border-t-[3px] border-[var(--brand)] p-1.5")}>
          <span className="flex justify-between gap-1">
            <span className="block size-2.5 rounded-sm bg-[var(--brand)]" />
            <span className="grid w-1/2 grid-cols-2 gap-[2px]">
              <span className="block h-[5px] bg-slate-100" />
              <span className="block h-[5px] bg-[color-mix(in_srgb,var(--brand)_20%,white)]" />
              <span className="block h-[5px] bg-slate-100" />
              <span className="block h-[5px] bg-slate-100" />
            </span>
          </span>
          <span className="mt-2 block h-[5px] bg-[var(--brand)]" />
          <span className="block h-[5px] bg-white" />
          <span className="block h-[5px] bg-slate-100" />
          <span className="block h-[5px] bg-white" />
          {total}
        </span>
      );
    default:
      return (
        <span className={cx(box, "border-t-[3px] border-[var(--brand)] p-1.5")}>
          <span className="flex justify-between">
            <span className="block size-2.5 rounded-sm bg-[var(--brand)]" />
            <span className="block h-[4px] w-1/4 rounded-full bg-[var(--brand)]/70" />
          </span>
          {rows}
          {total}
        </span>
      );
  }
}
