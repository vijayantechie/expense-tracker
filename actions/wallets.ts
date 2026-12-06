"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { fromDateInput } from "@/lib/format";
import { transferSchema, walletSchema, type FieldErrors } from "@/lib/validations";
import type { FormResult } from "./categories";

const empty = (v: FormDataEntryValue | null) => (v === null || v === "" ? undefined : String(v));
const fail = (fieldErrors: FieldErrors): FormResult => ({ ok: false, ts: Date.now(), fieldErrors });

function refresh() {
  for (const p of ["/accounts", "/dashboard", "/transactions"]) revalidatePath(p);
}

export async function saveWallet(_prev: FormResult, formData: FormData): Promise<FormResult> {
  const userId = await requireUserId();
  const parsed = walletSchema.safeParse({
    id: empty(formData.get("id")),
    name: formData.get("name"),
    type: formData.get("type"),
    last4: empty(formData.get("last4")),
    creditLimit: formData.get("creditLimit") ?? "",
    dueDay: empty(formData.get("dueDay")),
  });
  if (!parsed.success) return fail(parsed.error.flatten().fieldErrors);
  const { id, name, type, last4, creditLimit, dueDay } = parsed.data;
  const isCard = type === "CARD";
  const data = {
    name,
    type,
    last4: last4 ?? null,
    creditLimit: isCard ? (creditLimit ?? null) : null,
    dueDay: isCard ? (dueDay ?? null) : null,
  };

  if (id) {
    const result = await prisma.wallet.updateMany({ where: { id, userId }, data });
    if (result.count === 0) return { ok: false, ts: Date.now(), error: "That account no longer exists." };
  } else {
    const count = await prisma.wallet.count({ where: { userId, archived: false } });
    await prisma.wallet.create({ data: { ...data, userId, isDefault: count === 0 } });
  }
  refresh();
  return { ok: true, ts: Date.now() };
}

/** Deletes an unused account; one with history is archived (hidden) so old reports stay correct. */
export async function removeWallet(_prev: FormResult, formData: FormData): Promise<FormResult> {
  const userId = await requireUserId();
  const id = String(formData.get("id") ?? "");
  const wallet = await prisma.wallet.findFirst({ where: { id, userId } });
  if (!wallet) return { ok: false, ts: Date.now(), error: "That account no longer exists." };

  const [txns, transfers] = await Promise.all([
    prisma.transaction.count({ where: { walletId: id } }),
    prisma.transfer.count({ where: { OR: [{ fromId: id }, { toId: id }] } }),
  ]);
  if (txns + transfers === 0) await prisma.wallet.delete({ where: { id } });
  else await prisma.wallet.update({ where: { id }, data: { archived: true, isDefault: false } });

  if (wallet.isDefault) {
    const next = await prisma.wallet.findFirst({ where: { userId, archived: false }, orderBy: { createdAt: "asc" } });
    if (next) await prisma.wallet.update({ where: { id: next.id }, data: { isDefault: true } });
  }
  refresh();
  return { ok: true, ts: Date.now() };
}

export async function makeDefaultWallet(formData: FormData) {
  const userId = await requireUserId();
  const id = String(formData.get("id") ?? "");
  const wallet = await prisma.wallet.findFirst({ where: { id, userId, archived: false } });
  if (!wallet) return;
  await prisma.$transaction([
    prisma.wallet.updateMany({ where: { userId }, data: { isDefault: false } }),
    prisma.wallet.update({ where: { id }, data: { isDefault: true } }),
  ]);
  refresh();
}

export async function saveTransfer(_prev: FormResult, formData: FormData): Promise<FormResult> {
  const userId = await requireUserId();
  const parsed = transferSchema.safeParse({
    fromId: formData.get("fromId"),
    toId: formData.get("toId"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    note: empty(formData.get("note")),
  });
  if (!parsed.success) return fail(parsed.error.flatten().fieldErrors);
  const { fromId, toId, amount, date, note } = parsed.data;

  const owned = await prisma.wallet.count({ where: { userId, id: { in: [fromId, toId] } } });
  if (owned !== 2) return { ok: false, ts: Date.now(), error: "Pick two of your own accounts." };

  await prisma.transfer.create({ data: { userId, fromId, toId, amount, date: fromDateInput(date), note: note ?? null } });
  refresh();
  return { ok: true, ts: Date.now() };
}

export async function deleteTransfer(formData: FormData) {
  const userId = await requireUserId();
  const id = String(formData.get("id") ?? "");
  await prisma.transfer.deleteMany({ where: { id, userId } });
  refresh();
}
