import { addDays, addMonths, addWeeks, addYears } from "date-fns";
import type { Frequency } from "@prisma/client";

/** Next date after `date` for a frequency. Dates are kept at 12:00 UTC. */
export function advance(date: Date, frequency: Frequency): Date {
  switch (frequency) {
    case "DAILY":
      return addDays(date, 1);
    case "WEEKLY":
      return addWeeks(date, 1);
    case "YEARLY":
      return addYears(date, 1);
    default:
      return addMonths(date, 1); // 31 Jan → 28/29 Feb (date-fns clamps to the month's last day)
  }
}

/** All dates a rule falls on between `from` and `to` (inclusive), starting at its nextDate. */
export function occurrences(
  rule: { nextDate: Date; endDate: Date | null; frequency: Frequency },
  from: Date,
  to: Date,
  limit = 400,
): Date[] {
  const out: Date[] = [];
  let d = rule.nextDate;
  let guard = 0;
  while (d <= to && guard++ < limit) {
    if (rule.endDate && d > rule.endDate) break;
    if (d >= from) out.push(d);
    d = advance(d, rule.frequency);
  }
  return out;
}

/** Rough amount per month, used for "fixed costs / month". */
export function monthlyAmount(amount: number, frequency: Frequency) {
  switch (frequency) {
    case "DAILY":
      return amount * 30.44;
    case "WEEKLY":
      return (amount * 52) / 12;
    case "YEARLY":
      return amount / 12;
    default:
      return amount;
  }
}

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  DAILY: "Daily",
  WEEKLY: "Weekly",
  MONTHLY: "Monthly",
  YEARLY: "Yearly",
};
