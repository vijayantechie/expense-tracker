import {
  differenceInCalendarDays,
  eachDayOfInterval,
  eachMonthOfInterval,
  eachQuarterOfInterval,
  eachWeekOfInterval,
  format,
  getQuarter,
  startOfWeek,
} from "date-fns";
import type { DateRange, Period } from "@/lib/date-range";

export type Unit = "day" | "week" | "month" | "quarter";
export type Bucket = { key: string; label: string; start: Date; income: number; expense: number; upcoming: boolean };

/** How to group the chart for a period: week → days, month → weeks, year → months/quarters. */
export function unitFor(period: Period, range: DateRange, quarterly: boolean): Unit {
  if (period === "week") return "day";
  if (period === "month") return "week";
  if (period === "year") return quarterly ? "quarter" : "month";
  const days = differenceInCalendarDays(range.end, range.start) + 1;
  return days <= 31 ? "day" : days <= 184 ? "week" : "month";
}

export function bucketKey(date: Date, unit: Unit, weekStartsOn: 0 | 1) {
  switch (unit) {
    case "day":
      return format(date, "yyyy-MM-dd");
    case "week":
      return format(startOfWeek(date, { weekStartsOn }), "yyyy-MM-dd");
    case "month":
      return format(date, "yyyy-MM");
    case "quarter":
      return `${format(date, "yyyy")}-Q${getQuarter(date)}`;
  }
}

export function makeBuckets(range: DateRange, unit: Unit, weekStartsOn: 0 | 1, now = new Date()): Bucket[] {
  const interval = { start: range.start, end: range.end };
  const starts =
    unit === "day"
      ? eachDayOfInterval(interval)
      : unit === "week"
        ? eachWeekOfInterval(interval, { weekStartsOn })
        : unit === "month"
          ? eachMonthOfInterval(interval)
          : eachQuarterOfInterval(interval);

  return starts.map((start) => {
    const label =
      unit === "day"
        ? format(start, starts.length <= 7 ? "EEE d" : "d MMM")
        : unit === "week"
          ? format(start < range.start ? range.start : start, "d MMM")
          : unit === "month"
            ? format(start, "MMM")
            : `Q${getQuarter(start)}`;
    return { key: bucketKey(start, unit, weekStartsOn), label, start, income: 0, expense: 0, upcoming: start > now };
  });
}
