import Link from "next/link";
import clsx from "clsx";
import type { ComponentProps, ReactNode } from "react";
import type { InvoiceStatus } from "@/lib/types";
import { STATUS_LABEL } from "@/lib/format";

export { clsx as cx };

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "lg" | "sm";

const base =
  "inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap select-none rounded-md " +
  "transition-[background-color,transform,box-shadow,color] duration-150 ease-out active:scale-[0.97] " +
  "disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 cursor-pointer";

const variants: Record<Variant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover shadow-sm",
  secondary: "bg-surface text-ink border border-border hover:bg-surface-2",
  ghost: "text-ink hover:bg-surface-2",
  danger: "bg-surface text-danger border border-border hover:bg-danger-soft",
};

const sizes: Record<Size, string> = {
  sm: "min-h-9 px-3 text-sm",
  md: "min-h-12 px-5 text-[15px]",
  lg: "min-h-14 px-6 text-base",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return clsx(base, variants[variant], sizes[size], extra);
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function LinkButton({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

const fieldBase =
  "w-full rounded-md border border-border bg-surface px-3.5 text-base text-ink placeholder:text-subtle " +
  "transition-[border-color,box-shadow] duration-150 focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/15 " +
  "aria-[invalid=true]:border-danger";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={clsx(fieldBase, "min-h-12", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={clsx(fieldBase, "py-3 min-h-24", className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={clsx(fieldBase, "min-h-12 pr-8", className)} {...props} />;
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  optional,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
        {label}
        {optional && <span className="ml-1 font-normal text-subtle">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-sm text-subtle">{hint}</p>
      ) : null}
    </div>
  );
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={clsx("rounded-lg border border-border bg-surface shadow-sm", className)} {...props} />;
}

const pill: Record<InvoiceStatus, string> = {
  draft: "bg-surface-2 text-muted",
  sent: "bg-info-soft text-info",
  viewed: "bg-primary-soft text-primary",
  partial: "bg-warning-soft text-warning",
  paid: "bg-success-soft text-success",
  overdue: "bg-danger-soft text-danger",
  void: "bg-surface-2 text-subtle line-through",
};

const dot: Record<InvoiceStatus, string> = {
  draft: "bg-subtle",
  sent: "bg-info",
  viewed: "bg-primary",
  partial: "bg-warning",
  paid: "bg-success",
  overdue: "bg-danger",
  void: "bg-subtle",
};

/** Status is always colour + dot + label, never colour alone. */
export function StatusPill({ status, className }: { status: InvoiceStatus; className?: string }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        pill[status],
        className,
      )}
    >
      <span aria-hidden className={clsx("size-1.5 rounded-full", dot[status])} />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-6 py-14 text-center">
      <div className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary">{icon}</div>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="max-w-sm text-muted">{body}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold md:text-[32px]">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-2 font-bold tracking-tight", className)}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="9" fill="var(--primary)" />
        <path
          d="M10 8.5h7.2c3.1 0 5 1.6 5 4.1 0 1.6-.9 2.8-2.3 3.3 1.8.4 3 1.9 3 3.8 0 2.8-2.1 4.5-5.4 4.5H10V8.5Zm4 3.2v3.3h2.6c1.1 0 1.8-.6 1.8-1.7 0-1-.7-1.6-1.8-1.6H14Zm0 6.2v3.6h3c1.2 0 2-.7 2-1.8s-.8-1.8-2-1.8h-3Z"
          fill="var(--on-primary)"
        />
      </svg>
      <span className="text-lg">Billam</span>
    </span>
  );
}
