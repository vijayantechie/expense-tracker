import { z } from "zod";
import { ICON_NAMES } from "@/lib/category-options";

/** "1,250.50" → 1250.5 ; "" → undefined */
const money = (v: unknown) => (typeof v === "string" ? (v.replace(/[,\s₹]/g, "") === "" ? undefined : v.replace(/[,\s₹]/g, "")) : v);

const email = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password"),
});

export const registerSchema = z
  .object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email,
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .regex(/[0-9]/, "Add at least one number"),
  confirm: z.string().min(1, "Type your password again"),
  openingBalance: z.preprocess(
    money,
    z.coerce.number({ invalid_type_error: "Enter a number" }).min(0, "Can't be negative").max(1_000_000_000).default(0),
  ),
  currency: z.enum(["INR", "USD", "EUR"]).default("INR"),
  terms: z.literal("on", { errorMap: () => ({ message: "Please accept the terms" }) }),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords don't match", path: ["confirm"] });

export const transactionSchema = z.object({
  id: z.string().optional(),
  type: z.enum(["INCOME", "EXPENSE"]),
  amount: z.preprocess(
    money,
    z.coerce
      .number({ required_error: "Enter an amount", invalid_type_error: "Enter an amount" })
      .positive("Amount must be more than 0")
      .max(1_000_000_000),
  ),
  categoryId: z.string().min(1, "Pick a category"),
  walletId: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  paymentMethod: z.string().max(40).optional(),
  note: z.string().trim().max(200).optional(),
});

export const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Enter a name").max(40, "Keep it under 40 characters"),
  type: z.enum(["INCOME", "EXPENSE"]),
  icon: z.enum(ICON_NAMES, { errorMap: () => ({ message: "Pick an icon" }) }),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour"),
  // "" = leave the budget as it is, 0 = remove it
  budget: z.preprocess(
    money,
    z.coerce.number({ invalid_type_error: "Enter a number" }).min(0, "Can't be negative").max(1_000_000_000).optional(),
  ),
});

export const budgetSchema = z.object({
  categoryId: z.string().min(1, "Pick a category"),
  amount: z.preprocess(
    money,
    z.coerce
      .number({ invalid_type_error: "Enter a monthly limit" })
      .positive("Limit must be more than 0")
      .max(1_000_000_000),
  ),
  alertAt: z.coerce.number().int().min(50).max(100).default(80),
  rollover: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});

const optionalMoney = z.preprocess(
  money,
  z.coerce.number({ invalid_type_error: "Enter a number" }).min(0, "Can't be negative").max(1_000_000_000).optional(),
);
const positiveMoney = (msg: string) =>
  z.preprocess(
    money,
    z.coerce.number({ invalid_type_error: msg }).positive("Must be more than 0").max(1_000_000_000),
  );
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date");

export const walletSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Enter a name").max(40),
  type: z.enum(["BANK", "CASH", "WALLET", "CARD"]),
  last4: z
    .string()
    .trim()
    .regex(/^\d{4}$/, "Use the last 4 digits only")
    .optional(),
  creditLimit: optionalMoney,
  dueDay: z.coerce.number().int().min(1).max(31).optional(),
});

export const transferSchema = z
  .object({
    fromId: z.string().min(1, "Pick an account"),
    toId: z.string().min(1, "Pick an account"),
    amount: positiveMoney("Enter an amount"),
    date: dateStr,
    note: z.string().trim().max(120).optional(),
  })
  .refine((v) => v.fromId !== v.toId, { message: "Pick two different accounts", path: ["toId"] });

export const recurringSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().trim().min(1, "Enter a name").max(60),
    type: z.enum(["INCOME", "EXPENSE"]),
    amount: positiveMoney("Enter an amount"),
    categoryId: z.string().min(1, "Pick a category"),
    walletId: z.string().optional(),
    frequency: z.enum(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]),
    nextDate: dateStr,
    endDate: dateStr.optional(),
    mode: z.enum(["AUTO", "REMIND"]),
  })
  .refine((v) => !v.endDate || v.endDate >= v.nextDate, { message: "End date must be after the first date", path: ["endDate"] });

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  monthlyIncome: optionalMoney,
});

export const preferencesSchema = z.object({
  currency: z.enum(["INR", "USD", "EUR", "GBP"]),
  locale: z.enum(["en-IN", "en-US"]),
  weekStartsOn: z.coerce.number().int().min(0).max(1),
});

const flag = z.preprocess((v) => v === "on" || v === "true", z.boolean());
export const notificationPrefsSchema = z.object({
  notifyBudget: flag,
  notifyBills: flag,
  notifyLarge: flag,
  largeExpenseLimit: positiveMoney("Enter an amount"),
});

const newPassword = z.string().min(8, "Use at least 8 characters").regex(/[0-9]/, "Add at least one number");
export const changePasswordSchema = z
  .object({
    current: z.string().optional(),
    password: newPassword,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords don't match", path: ["confirm"] });

export const resetPasswordSchema = z
  .object({
    email,
    token: z.string().min(20),
    password: newPassword,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords don't match", path: ["confirm"] });

export const forgotSchema = z.object({ email });

export type FieldErrors = Partial<Record<string, string[]>>;
