"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { fromDateInput } from "@/lib/format";
import { transactionSchema, type FieldErrors } from "@/lib/validations";
import { checkExpenseAlerts } from "@/lib/alerts";

export type TxnFormState =
  | {
      ok: boolean;
      ts: number; // makes every result a new object, so the form can react to repeat saves
      intent?: "save" | "another";
      error?: string;
      fieldErrors?: FieldErrors;
      keep?: { type: "INCOME" | "EXPENSE"; date: string; walletId?: string; paymentMethod?: string };
    }
  | undefined;

const empty = (v: FormDataEntryValue | null) => (v === null || v === "" ? undefined : String(v));

export async function saveTransaction(_prev: TxnFormState, formData: FormData): Promise<TxnFormState> {
  const userId = await requireUserId();
  const intent = formData.get("intent") === "another" ? "another" : "save";

  const parsed = transactionSchema.safeParse({
    id: empty(formData.get("id")),
    type: formData.get("type"),
    amount: formData.get("amount"),
    categoryId: formData.get("categoryId"),
    walletId: empty(formData.get("walletId")),
    date: formData.get("date"),
    paymentMethod: empty(formData.get("paymentMethod")),
    note: empty(formData.get("note")),
  });
  if (!parsed.success) return { ok: false, ts: Date.now(), fieldErrors: parsed.error.flatten().fieldErrors };

  const { id, type, amount, categoryId, walletId, date, paymentMethod, note } = parsed.data;

  // Never trust ids from the browser: they must belong to this user.
  const category = await prisma.category.findFirst({ where: { id: categoryId, userId } });
  if (!category || category.type !== type) {
    return { ok: false, ts: Date.now(), fieldErrors: { categoryId: ["Pick a category"] } };
  }
  if (walletId) {
    const wallet = await prisma.wallet.findFirst({ where: { id: walletId, userId } });
    if (!wallet) return { ok: false, ts: Date.now(), fieldErrors: { walletId: ["Pick an account"] } };
  }

  const data = {
    type,
    amount,
    categoryId,
    walletId: walletId ?? null,
    date: fromDateInput(date),
    paymentMethod: paymentMethod ?? null,
    note: note ?? null,
  };

  if (id) {
    const result = await prisma.transaction.updateMany({ where: { id, userId }, data });
    if (result.count === 0) return { ok: false, ts: Date.now(), error: "That transaction no longer exists." };
  } else {
    await prisma.transaction.create({ data: { ...data, userId } });
    if (type === "EXPENSE") {
      await checkExpenseAlerts({ userId, categoryId, amount, date: data.date }).catch(() => undefined);
    }
  }

  revalidatePath("/transactions");
  revalidatePath("/dashboard");

  return { ok: true, ts: Date.now(), intent, keep: { type, date, walletId, paymentMethod } };
}

export async function deleteTransaction(formData: FormData) {
  const userId = await requireUserId();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await prisma.transaction.deleteMany({ where: { id, userId } });
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
}
