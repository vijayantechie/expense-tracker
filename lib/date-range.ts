import {
  addDays,
  differenceInCalendarDays,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subMonths,
  subWeeks,
  subYears,
} from "date-fns";

export type Period = "week" | "month" | "year" | "custom";

export const PERIODS: { value: Period; label: string; short: string }[] = [
  { value: "week", label: "This Week", short: "Week" },
  { value: "month", label: "This Month", short: "Month" },
  { value: "year", label: "This Year", short: "Year" },
  { value: "custom", label: "Custom", short: "Custom" },
];

export function parsePeriod(value: string | undefined): Period {
  return value === "week" || value === "year" || value === "custom" ? value : "month";
}

export type DateRange = { start: Date; end: Date; label: string; previous: { start: Date; end: Date } };

/** Turns a period (plus optional custom from/to "yyyy-mm-dd") into a date range. */
export function getDateRange(
  period: Period,
  from?: string,
  to?: string,
  weekStartsOn: 0 | 1 = 1,
  now = new Date(),
): DateRange {
  switch (period) {
    case "week": {
      const start = startOfWeek(now, { weekStartsOn });
      const end = endOfWeek(now, { weekStartsOn });
      return {
        start,
        end,
        label: `${format(start, "d MMM")} – ${format(end, "d MMM yyyy")}`,
        previous: { start: subWeeks(start, 1), end: subWeeks(end, 1) },
      };
    }
    case "year": {
      const start = startOfYear(now);
      const end = endOfYear(now);
      return {
        start,
        end,
        label: format(now, "yyyy"),
        previous: { start: subYears(start, 1), end: subYears(end, 1) },
      };
    }
    case "custom": {
      const valid = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
      const f = valid(from) ?? format(startOfMonth(now), "yyyy-MM-dd");
      const t = valid(to) ?? format(now, "yyyy-MM-dd");
      let start = new Date(`${f}T00:00:00.000Z`);
      let end = new Date(`${t}T23:59:59.999Z`);
      if (start > end) [start, end] = [new Date(`${t}T00:00:00.000Z`), new Date(`${f}T23:59:59.999Z`)];
      const days = differenceInCalendarDays(end, start) + 1;
      return {
        start,
        end,
        label: `${format(start, "d MMM")} – ${format(end, "d MMM yyyy")}`,
        previous: { start: addDays(start, -days), end: addDays(end, -days) },
      };
    }
    default: {
      const start = startOfMonth(now);
      const end = endOfMonth(now);
      return {
        start,
        end,
        label: format(now, "MMMM yyyy"),
        previous: { start: startOfMonth(subMonths(now, 1)), end: endOfMonth(subMonths(now, 1)) },
      };
    }
  }
}
