"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { signOut } from "@/auth";
import { fromDateInput } from "@/lib/format";
import {
  changePasswordSchema,
  notificationPrefsSchema,
  preferencesSchema,
  profileSchema,
  type FieldErrors,
} from "@/lib/validations";

export type SettingsState = { ok: boolean; ts: number; message?: string; error?: string; fieldErrors?: FieldErrors } | undefined;

const done = (message: string): SettingsState => ({ ok: true, ts: Date.now(), message });
const fail = (fieldErrors: FieldErrors): SettingsState => ({ ok: false, ts: Date.now(), fieldErrors });
const oops = (error: string): SettingsState => ({ ok: false, ts: Date.now(), error });

export async function saveProfile(_p: SettingsState, fd: FormData): Promise<SettingsState> {
  const userId = await requireUserId();
  const parsed = profileSchema.safeParse({ name: fd.get("name"), monthlyIncome: fd.get("monthlyIncome") ?? "" });
  if (!parsed.success) return fail(parsed.error.flatten().fieldErrors);
  await prisma.user.update({
    where: { id: userId },
    data: { name: parsed.data.name, monthlyIncome: parsed.data.monthlyIncome ?? null },
  });
  revalidatePath("/", "layout");
  return done("Profile saved.");
}

export async function savePreferences(_p: SettingsState, fd: FormData): Promise<SettingsState> {
  const userId = await requireUserId();
  const parsed = preferencesSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail(parsed.error.flatten().fieldErrors);
  await prisma.user.update({ where: { id: userId }, data: parsed.data });
  revalidatePath("/", "layout");
  return done("Preferences saved.");
}

export async function saveNotificationPrefs(_p: SettingsState, fd: FormData): Promise<SettingsState> {
  const userId = await requireUserId();
  const parsed = notificationPrefsSchema.safeParse({
    notifyBudget: fd.get("notifyBudget"),
    notifyBills: fd.get("notifyBills"),
    notifyLarge: fd.get("notifyLarge"),
    largeExpenseLimit: fd.get("largeExpenseLimit"),
  });
  if (!parsed.success) return fail(parsed.error.flatten().fieldErrors);
  await prisma.user.update({ where: { id: userId }, data: parsed.data });
  revalidatePath("/settings");
  return done("Notification settings saved.");
}

export async function changePassword(_p: SettingsState, fd: FormData): Promise<SettingsState> {
  const userId = await requireUserId();
  const parsed = changePasswordSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail(parsed.error.flatten().fieldErrors);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.password) {
    const ok = parsed.data.current && (await bcrypt.compare(parsed.data.current, user.password));
    if (!ok) return fail({ current: ["That's not your current password"] });
  }
  await prisma.user.update({ where: { id: userId }, data: { password: await bcrypt.hash(parsed.data.password, 12) } });
  return done(user.password ? "Password updated." : "Password set. You can now sign in with email too.");
}

/** Imports a CSV with columns: Date, Type, Category, Amount[, Currency, Account, Payment method, Note]. */
export async function importTransactions(_p: SettingsState, fd: FormData): Promise<SettingsState> {
  const userId = await requireUserId();
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return oops("Choose a CSV file first.");
  if (file.size > 2_000_000) return oops("That file is too big. Keep it under 2 MB.");

  const rows = parseCsv((await file.text()).replace(/^﻿/, ""));
  if (rows.length < 2) return oops("The file has no rows to import.");
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);
  const [iDate, iType, iCat, iAmount, iAccount, iMethod, iNote] = ["date", "type", "category", "amount", "account", "payment method", "note"].map(col);
  if (iDate < 0 || iCat < 0 || iAmount < 0) return oops('The first row needs at least "Date", "Category" and "Amount" columns.');

  const [categories, wallets] = await Promise.all([
    prisma.category.findMany({ where: { userId } }),
    prisma.wallet.findMany({ where: { userId } }),
  ]);
  const findCat = (name: string, type: "INCOME" | "EXPENSE") =>
    categories.find((c) => c.type === type && c.name.toLowerCase() === name.toLowerCase()) ??
    categories.find((c) => c.type === type && c.name === (type === "INCOME" ? "Other income" : "Other"));

  const data = [];
  let skipped = 0;
  for (const r of rows.slice(1)) {
    const date = (r[iDate] ?? "").trim();
    const raw = Number((r[iAmount] ?? "").replace(/[,\s₹$€£]/g, ""));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !raw) {
      skipped++;
      continue;
    }
    const typeText = iType >= 0 ? (r[iType] ?? "").trim().toLowerCase() : "";
    // With a Type column: "Income" / "Expense". Without one: negative amounts are expenses, positive are income.
    const type: "INCOME" | "EXPENSE" =
      iType >= 0 ? (typeText.startsWith("inc") ? "INCOME" : "EXPENSE") : raw < 0 ? "EXPENSE" : "INCOME";
    const category = findCat((r[iCat] ?? "").trim(), type);
    if (!category) {
      skipped++;
      continue;
    }
    const accountName = iAccount >= 0 ? (r[iAccount] ?? "").trim().toLowerCase() : "";
    data.push({
      userId,
      type,
      amount: Math.abs(raw),
      date: fromDateInput(date),
      categoryId: category.id,
      walletId: wallets.find((w) => w.name.toLowerCase() === accountName)?.id ?? null,
      paymentMethod: iMethod >= 0 ? (r[iMethod] ?? "").trim().slice(0, 40) || null : null,
      note: iNote >= 0 ? (r[iNote] ?? "").trim().slice(0, 200) || null : null,
    });
  }
  if (data.length === 0) return oops(`Nothing could be imported (${skipped} rows skipped). Dates must look like 2026-12-06.`);
  if (data.length > 5000) return oops("Import up to 5,000 rows at a time.");

  await prisma.transaction.createMany({ data });
  for (const p of ["/transactions", "/dashboard", "/reports", "/budgets", "/categories"]) revalidatePath(p);
  return done(`Imported ${data.length} transaction${data.length === 1 ? "" : "s"}${skipped ? `, skipped ${skipped}` : ""}.`);
}

export async function deleteAccount(_p: SettingsState, fd: FormData): Promise<SettingsState> {
  const userId = await requireUserId();
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (String(fd.get("confirm") ?? "").trim().toLowerCase() !== user.email) {
    return fail({ confirm: ["Type your email exactly to confirm"] });
  }
  // Transactions first, then the user (everything else cascades).
  await prisma.$transaction([prisma.transaction.deleteMany({ where: { userId } }), prisma.user.delete({ where: { id: userId } })]);
  await signOut({ redirectTo: "/register" });
  return done("Deleted");
}

/** Small CSV parser that understands quotes and commas inside quotes. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows.map((r) => r.map((c) => (c.startsWith("'") && /^'[=+\-@]/.test(c) ? c.slice(1) : c)));
}
