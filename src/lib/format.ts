import type { InvoiceStatus } from "./types";

const DAY = 86_400_000;

/** "10 Dec 2026" */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? iso + "T00:00:00" : iso);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Today's date as YYYY-MM-DD in Lagos time. */
export function todayISO(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
}

export function addDaysISO(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00Z");
  return new Date(d.getTime() + days * DAY).toISOString().slice(0, 10);
}

/** Whole days from today until the date (negative when past). */
export function daysUntil(iso: string): number {
  const today = new Date(todayISO() + "T00:00:00Z").getTime();
  const target = new Date(iso + "T00:00:00Z").getTime();
  return Math.round((target - today) / DAY);
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} d ago`;
  return formatDate(iso);
}

export const STATUS_LABEL: Record<InvoiceStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  viewed: "Viewed",
  partial: "Part paid",
  paid: "Paid",
  overdue: "Overdue",
  void: "Void",
};

/** Human line for the due date: "Due in 3 days", "Due today", "4 days overdue". */
export function dueLabel(status: InvoiceStatus, dueDate: string): string {
  if (status === "paid") return "Paid";
  if (status === "void") return "Voided";
  const d = daysUntil(dueDate);
  if (d > 1) return `Due in ${d} days`;
  if (d === 1) return "Due tomorrow";
  if (d === 0) return "Due today";
  return `${-d} day${d === -1 ? "" : "s"} overdue`;
}

/** Nigerian numbers to international format for wa.me links. 0803… -> 234803… */
export function toWhatsAppNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("234")) return digits;
  if (digits.startsWith("0") && digits.length === 11) return "234" + digits.slice(1);
  if (digits.length >= 10) return digits;
  return null;
}
