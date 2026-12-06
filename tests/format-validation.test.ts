import { describe, expect, it } from "vitest";
import { formatMoney, formatSigned, fromDateInput, percent, toDateInput } from "@/lib/format";
import { registerSchema, transactionSchema, transferSchema } from "@/lib/validations";

describe("money formatting", () => {
  it("uses Indian grouping by default", () => {
    expect(formatMoney(132000)).toBe("₹1,32,000");
    expect(formatMoney(1250.5)).toBe("₹1,250.5");
  });
  it("supports international grouping", () => {
    expect(formatMoney(132000, "USD", "en-US")).toBe("$132,000");
  });
  it("adds + and − signs", () => {
    expect(formatSigned(500, "INCOME")).toBe("+₹500");
    expect(formatSigned(500, "EXPENSE")).toBe("−₹500");
  });
  it("works out percentages safely", () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(5, 0)).toBe(0);
  });
});

describe("dates", () => {
  it("stores a day at 12:00 UTC and reads it back", () => {
    const d = fromDateInput("2026-12-06");
    expect(d.toISOString()).toBe("2026-12-06T12:00:00.000Z");
    expect(toDateInput(d)).toBe("2026-12-06");
  });
});

describe("validation", () => {
  const base = { type: "EXPENSE", categoryId: "c1", date: "2026-12-06" };

  it("accepts amounts with commas and a ₹ sign", () => {
    const r = transactionSchema.safeParse({ ...base, amount: "₹1,250.50" });
    expect(r.success && r.data.amount).toBe(1250.5);
  });

  it("rejects empty or zero amounts", () => {
    expect(transactionSchema.safeParse({ ...base, amount: "" }).success).toBe(false);
    expect(transactionSchema.safeParse({ ...base, amount: "0" }).success).toBe(false);
  });

  it("needs the terms box on sign-up and treats an empty starting balance as 0", () => {
    const user = { name: "Ravi Kumar", email: "RAVI@Example.com ", password: "secret123", confirm: "secret123", openingBalance: "", currency: "INR" };
    expect(registerSchema.safeParse(user).success).toBe(false);
    const ok = registerSchema.safeParse({ ...user, terms: "on" });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.openingBalance).toBe(0);
      expect(ok.data.email).toBe("ravi@example.com");
    }
    expect(registerSchema.safeParse({ ...user, terms: "on", confirm: "different1" }).success).toBe(false);
  });

  it("won't transfer to the same account", () => {
    const r = transferSchema.safeParse({ fromId: "a", toId: "a", amount: "100", date: "2026-12-06" });
    expect(r.success).toBe(false);
  });
});
