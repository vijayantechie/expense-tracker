import { describe, expect, it } from "vitest";
import { getDateRange, parsePeriod } from "@/lib/date-range";

const now = new Date("2026-12-06T10:00:00Z"); // a Sunday

describe("getDateRange", () => {
  it("month covers the whole calendar month", () => {
    const r = getDateRange("month", undefined, undefined, 1, now);
    expect(r.start.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(r.end.toISOString()).toBe("2026-12-31T23:59:59.999Z");
    expect(r.label).toBe("December 2026");
    expect(r.previous.start.toISOString()).toBe("2026-11-01T00:00:00.000Z");
  });

  it("week starts on Monday by default", () => {
    const r = getDateRange("week", undefined, undefined, 1, now);
    expect(r.start.toISOString()).toBe("2026-11-30T00:00:00.000Z");
    expect(r.end.toISOString()).toBe("2026-12-06T23:59:59.999Z");
  });

  it("week can start on Sunday", () => {
    const r = getDateRange("week", undefined, undefined, 0, now);
    expect(r.start.toISOString()).toBe("2026-12-06T00:00:00.000Z");
  });

  it("year covers January to December", () => {
    const r = getDateRange("year", undefined, undefined, 1, now);
    expect(r.start.toISOString()).toBe("2026-01-01T00:00:00.000Z");
    expect(r.end.toISOString()).toBe("2026-12-31T23:59:59.999Z");
    expect(r.label).toBe("2026");
  });

  it("custom uses the given dates and fixes a reversed range", () => {
    const r = getDateRange("custom", "2026-12-06", "2026-12-01", 1, now);
    expect(r.start.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(r.end.toISOString()).toBe("2026-12-06T23:59:59.999Z");
    // previous period has the same length (6 days) right before it
    expect(r.previous.start.toISOString()).toBe("2026-11-25T00:00:00.000Z");
  });

  it("custom ignores invalid dates", () => {
    const r = getDateRange("custom", "nope", undefined, 1, now);
    expect(r.start.toISOString()).toBe("2026-12-01T00:00:00.000Z");
  });
});

describe("parsePeriod", () => {
  it("falls back to month", () => {
    expect(parsePeriod(undefined)).toBe("month");
    expect(parsePeriod("decade")).toBe("month");
    expect(parsePeriod("week")).toBe("week");
  });
});
