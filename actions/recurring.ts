"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { fromDateInput } from "@/lib/format";
import { processDueRecurring } from "@/lib/recurring-runner";
import { recurringSchema, type FieldErrors } from "@/lib/validations";
import type { FormResult } from "./categories";

const empty = (v: FormDataEntryValue | null) => (v === null || v === "" ? undefined : String(v));
const fail = (fieldErrors: FieldErrors): FormResult => ({ ok: false, ts: Date.now(), fieldErrors });

function refresh() {
  for (const p of ["/recurring", "/transactions", "/dashboard"]) revalidatePath(p);
}

export async function saveRecurring(_prev: FormResult, formData: FormData): Promise<FormResult> {
  const userId = await requireUserId();
  const parsed = recurringSchema.safeParse({
    id: empty(formData.get("id")),
    name: formData.get("name"),
    type: formData.get("type"),
    amount: formData.get("amount"),
    categoryId: formData.get("categoryId"),
    walletId: empty(formData.get("walletId")),
    frequency: formData.get("frequency"),
    nextDate: formData.get("nextDate"),
    endDate: empty(formData.get("endDate")),
    mode: formData.get("mode"),
  });
  if (!parsed.success) return fail(parsed.error.flatten().fieldErrors);
  const v = parsed.data;

  const category = await prisma.category.findFirst({ where: { id: v.categoryId, userId, type: v.type } });
  if (!category) return fail({ categoryId: ["Pick a category"] });
  if (v.walletId && !(await prisma.wallet.findFirst({ where: { id: v.walletId, userId } }))) {
    return fail({ walletId: ["Pick an account"] });
  }

  const data = {
    name: v.name,
    type: v.type,
    amount: v.amount,
    categoryId: v.categoryId,
    walletId: v.walletId ?? null,
    frequency: v.frequency,
    nextDate: fromDateInput(v.nextDate),
    endDate: v.endDate ? fromDateInput(v.endDate) : null,
    mode: v.mode,
  };

  if (v.id) {
    const r = await prisma.recurring.updateMany({ where: { id: v.id, userId }, data: { ...data, active: true } });
    if (r.count === 0) return { ok: false, ts: Date.now(), error: "That item no longer exists." };
  } else {
    await prisma.recurring.create({ data: { ...data, userId } });
  }

  // If the first date is today or earlier, add it straight away.
  await processDueRecurring(userId);
  refresh();
  return { ok: true, ts: Date.now() };
}

export async function toggleRecurring(formData: FormData) {
  const userId = await requireUserId();
  const id = String(formData.get("id") ?? "");
  const rule = await prisma.recurring.findFirst({ where: { id, userId } });
  if (!rule) return;
  const resuming = !rule.active;
  let nextDate = rule.nextDate;
  if (resuming) {
    // Skip the dates missed while paused instead of adding them all at once.
    const today = new Date().toISOString().slice(0, 10);
    if (nextDate < fromDateInput(today)) nextDate = fromDateInput(today);
  }
  await prisma.recurring.update({ where: { id }, data: { active: resuming, nextDate } });
  if (resuming) await processDueRecurring(userId);
  refresh();
}

export async function deleteRecurring(formData: FormData) {
  const userId = await requireUserId();
  const id = String(formData.get("id") ?? "");
  await prisma.recurring.deleteMany({ where: { id, userId } }); // past transactions stay
  refresh();
}
