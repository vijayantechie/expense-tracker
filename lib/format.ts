import { format } from "date-fns";

type Money = number | string | { toString(): string } | null | undefined;

/** Prisma Decimal / string / number → number */
export function toNumber(value: Money): number {
  if (value === null || value === undefined) return 0;
  return typeof value === "number" ? value : Number(value.toString());
}

/** ₹1,32,000 (Indian grouping by default) */
export function formatMoney(value: Money, currency = "INR", locale = "en-IN"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(toNumber(value));
}

/** +₹500 / −₹500 */
export function formatSigned(value: Money, type: "INCOME" | "EXPENSE", currency = "INR", locale = "en-IN") {
  return (type === "INCOME" ? "+" : "−") + formatMoney(Math.abs(toNumber(value)), currency, locale);
}

export function formatDay(date: Date) {
  return format(date, "d MMM yyyy");
}

/** Date → "2026-12-06" using the date's UTC day (transactions are stored at 12:00 UTC). */
export function toDateInput(date: Date) {
  return date.toISOString().slice(0, 10);
}

/** "2026-12-06" → Date at 12:00 UTC, so the calendar day is the same in every time zone. */
export function fromDateInput(value: string) {
  return new Date(`${value}T12:00:00.000Z`);
}

export function percent(part: number, whole: number) {
  if (!whole) return 0;
  return Math.round((part / whole) * 100);
}
