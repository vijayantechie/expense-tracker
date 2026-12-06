"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { categorySchema, type FieldErrors } from "@/lib/validations";

export type FormResult = { ok: boolean; ts: number; error?: string; fieldErrors?: FieldErrors } | undefined;

function refresh() {
  for (const p of ["/categories", "/budgets", "/dashboard", "/transactions", "/reports"]) revalidatePath(p);
}

const empty = (v: FormDataEntryValue | null) => (v === null || v === "" ? undefined : String(v));

export async function saveCategory(_prev: FormResult, formData: FormData): Promise<FormResult> {
  const userId = await requireUserId();
  const parsed = categorySchema.safeParse({
    id: empty(formData.get("id")),
    name: formData.get("name"),
    type: formData.get("type"),
    icon: formData.get("icon"),
    color: formData.get("color"),
    budget: formData.get("budget") ?? "",
  });
  if (!parsed.success) return { ok: false, ts: Date.now(), fieldErrors: parsed.error.flatten().fieldErrors };
  const { id, name, type, icon, color, budget } = parsed.data;

  try {
    let categoryId = id;
    if (id) {
      const existing = await prisma.category.findFirst({ where: { id, userId, isSystem: false } });
      if (!existing) return { ok: false, ts: Date.now(), error: "That category no longer exists." };
      // Changing the type would mix income and expense history, so it stays as it was.
      await prisma.category.update({ where: { id }, data: { name, icon, color } });
      if (existing.type !== "EXPENSE") categoryId = undefined; // budgets are for expenses only
    } else {
      const created = await prisma.category.create({ data: { userId, name, type, icon, color } });
      categoryId = type === "EXPENSE" ? created.id : undefined;
    }

    if (categoryId && budget !== undefined) {
      if (budget > 0) {
        await prisma.budget.upsert({
          where: { categoryId },
          create: { userId, categoryId, amount: budget },
          update: { amount: budget },
        });
      } else {
        await prisma.budget.deleteMany({ where: { categoryId, userId } });
      }
    }
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { ok: false, ts: Date.now(), fieldErrors: { name: ["You already have a category with this name"] } };
    }
    throw e;
  }

  refresh();
  return { ok: true, ts: Date.now() };
}

export async function deleteCategory(_prev: FormResult, formData: FormData): Promise<FormResult> {
  const userId = await requireUserId();
  const id = String(formData.get("id") ?? "");
  const category = await prisma.category.findFirst({ where: { id, userId, isSystem: false } });
  if (!category) return { ok: false, ts: Date.now(), error: "That category no longer exists." };

  const used = await prisma.transaction.count({ where: { categoryId: id, userId } });
  if (used > 0) {
    return {
      ok: false,
      ts: Date.now(),
      error: `${used} transaction${used === 1 ? " uses" : "s use"} this category. Move or delete ${used === 1 ? "it" : "them"} first.`,
    };
  }

  await prisma.category.delete({ where: { id } }); // its budget and recurring items go with it
  refresh();
  return { ok: true, ts: Date.now() };
}
