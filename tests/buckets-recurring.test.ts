import { describe, expect, it } from "vitest";
import { getDateRange } from "@/lib/date-range";
import { bucketKey, makeBuckets, unitFor } from "@/lib/buckets";
import { advance, monthlyAmount, occurrences } from "@/lib/recurring";

const now = new Date("2026-12-06T10:00:00Z");

describe("report buckets", () => {
  it("picks the right grouping for each period", () => {
    const month = getDateRange("month", undefined, undefined, 1, now);
    expect(unitFor("week", month, false)).toBe("day");
    expect(unitFor("month", month, false)).toBe("week");
    expect(unitFor("year", month, false)).toBe("month");
    expect(unitFor("year", month, true)).toBe("quarter");
    expect(unitFor("custom", getDateRange("custom", "2026-01-01", "2026-12-31", 1, now), false)).toBe("month");
  });

  it("splits December into 5 weeks and marks future ones as upcoming", () => {
    const range = getDateRange("month", undefined, undefined, 1, now);
    const buckets = makeBuckets(range, "week", 1, now);
    expect(buckets).toHaveLength(5);
    expect(buckets[0].label).toBe("1 Dec");
    expect(buckets.filter((b) => b.upcoming)).toHaveLength(4);
  });

  it("puts a transaction in its week", () => {
    expect(bucketKey(new Date("2026-12-03T12:00:00Z"), "week", 1)).toBe("2026-11-30");
    expect(bucketKey(new Date("2026-08-15T12:00:00Z"), "quarter", 1)).toBe("2026-Q3");
  });
});

describe("recurring dates", () => {
  it("monthly on the 31st clamps to the end of February", () => {
    expect(advance(new Date("2026-01-31T12:00:00Z"), "MONTHLY").toISOString()).toBe("2026-02-28T12:00:00.000Z");
  });

  it("lists weekly dates in a range and stops at the end date", () => {
    const rule = { nextDate: new Date("2026-12-06T12:00:00Z"), endDate: null, frequency: "WEEKLY" as const };
    const to = new Date("2026-12-31T23:59:59Z");
    expect(occurrences(rule, now, to)).toHaveLength(4); // 6, 13, 20, 27
    expect(occurrences({ ...rule, endDate: new Date("2026-12-20T12:00:00Z") }, now, to)).toHaveLength(3);
  });

  it("converts amounts to a monthly figure", () => {
    expect(monthlyAmount(1200, "YEARLY")).toBe(100);
    expect(Math.round(monthlyAmount(100, "WEEKLY"))).toBe(433);
    expect(monthlyAmount(799, "MONTHLY")).toBe(799);
  });
});
