"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { budgetSchema } from "@/lib/validations";
import type { FormResult } from "./categories";

function refresh() {
  for (const p of ["/budgets", "/categories", "/dashboard"]) revalidatePath(p);
}

export async function saveBudget(_prev: FormResult, formData: FormData): Promise<FormResult> {
  const userId = await requireUserId();
  const parsed = budgetSchema.safeParse({
    categoryId: formData.get("categoryId"),
    amount: formData.get("amount"),
    alertAt: formData.get("alertAt") ?? 80,
    rollover: formData.get("rollover"),
  });
  if (!parsed.success) return { ok: false, ts: Date.now(), fieldErrors: parsed.error.flatten().fieldErrors };
  const { categoryId, amount, alertAt, rollover } = parsed.data;

  const category = await prisma.category.findFirst({ where: { id: categoryId, userId, type: "EXPENSE", isSystem: false } });
  if (!category) return { ok: false, ts: Date.now(), fieldErrors: { categoryId: ["Pick an expense category"] } };

  await prisma.budget.upsert({
    where: { categoryId },
    create: { userId, categoryId, amount, alertAt, rollover },
    update: { amount, alertAt, rollover },
  });
  refresh();
  return { ok: true, ts: Date.now() };
}

export async function deleteBudget(_prev: FormResult, formData: FormData): Promise<FormResult> {
  const userId = await requireUserId();
  const categoryId = String(formData.get("categoryId") ?? "");
  await prisma.budget.deleteMany({ where: { categoryId, userId } });
  refresh();
  return { ok: true, ts: Date.now() };
}
