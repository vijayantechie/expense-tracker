"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { checkExpenseAlerts } from "@/lib/alerts";
import { splitMessages } from "@/lib/sms-parser";
import { guessCategoryId, hashKey, ingestSms, merchantKeyword } from "@/lib/sms-ingest";

function refresh() {
  for (const p of ["/sms", "/transactions", "/dashboard", "/accounts", "/budgets", "/reports"]) revalidatePath(p);
}

async function walletFor(userId: string, last4: string | null) {
  const wallets = await prisma.wallet.findMany({ where: { userId, archived: false }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] });
  return (last4 && wallets.find((w) => w.last4 === last4)) || wallets[0] || null;
}

function paymentMethodFrom(raw: string) {
  if (/\bupi\b|vpa|@ok|@ybl|@paytm|@axl|@ibl/i.test(raw)) return "UPI";
  if (/\bcredit card\b/i.test(raw)) return "Credit card";
  if (/\bcard\b/i.test(raw)) return "Debit card";
  if (/\batm\b/i.test(raw)) return "Cash";
  if (/\bneft|imps|rtgs\b/i.test(raw)) return "Net banking";
  return null;
}

async function learn(userId: string, merchant: string | null, categoryId: string) {
  const keyword = merchantKeyword(merchant);
  if (!keyword) return;
  await prisma.merchantRule.upsert({
    where: { userId_keyword: { userId, keyword } },
    create: { userId, keyword, categoryId },
    update: { categoryId },
  });
}

/** Turns one SMS into a new transaction. */
async function addOne(userId: string, smsId: string, categoryId?: string | null, walletId?: string | null) {
  const sms = await prisma.smsImport.findFirst({ where: { id: smsId, userId, status: "PENDING" } });
  if (!sms) return false;
  const catId = categoryId || (await guessCategoryId(userId, sms.type, sms.merchant, sms.raw));
  if (!catId) return false;
  const category = await prisma.category.findFirst({ where: { id: catId, userId, type: sms.type } });
  if (!category) return false;
  const wallet = walletId ? await prisma.wallet.findFirst({ where: { id: walletId, userId } }) : await walletFor(userId, sms.last4);

  const txn = await prisma.transaction.create({
    data: {
      userId,
      type: sms.type,
      amount: sms.amount,
      date: sms.date,
      categoryId: category.id,
      walletId: wallet?.id ?? null,
      note: sms.merchant ?? (sms.type === "EXPENSE" ? "Bank debit" : "Bank credit"),
      paymentMethod: paymentMethodFrom(sms.raw),
    },
  });
  await prisma.smsImport.update({ where: { id: sms.id }, data: { status: "ADDED", transactionId: txn.id } });
  await learn(userId, sms.merchant, category.id);
  if (sms.type === "EXPENSE") {
    await checkExpenseAlerts({ userId, categoryId: category.id, amount: Number(sms.amount), date: sms.date }).catch(() => undefined);
  }
  return true;
}

export async function addSms(formData: FormData) {
  const userId = await requireUserId();
  await addOne(userId, String(formData.get("id") ?? ""), String(formData.get("categoryId") ?? "") || null, String(formData.get("walletId") ?? "") || null);
  refresh();
}

/** Links the SMS to a transaction you already entered, and fills in what was missing. No duplicate is created. */
export async function mergeSms(formData: FormData) {
  const userId = await requireUserId();
  const sms = await prisma.smsImport.findFirst({ where: { id: String(formData.get("id") ?? ""), userId, status: "PENDING" } });
  const txnId = String(formData.get("transactionId") ?? "") || sms?.matchId;
  if (!sms || !txnId) return;
  const txn = await prisma.transaction.findFirst({ where: { id: txnId, userId } });
  if (!txn) return;

  const wallet = !txn.walletId && sms.last4 ? await walletFor(userId, sms.last4) : null;
  await prisma.transaction.update({
    where: { id: txn.id },
    data: {
      ...(wallet && { walletId: wallet.id }),
      ...(!txn.note && sms.merchant && { note: sms.merchant }),
      ...(!txn.paymentMethod && { paymentMethod: paymentMethodFrom(sms.raw) }),
    },
  });
  await prisma.smsImport.update({ where: { id: sms.id }, data: { status: "MATCHED", transactionId: txn.id } });
  await learn(userId, sms.merchant, txn.categoryId);
  refresh();
}

export async function ignoreSms(formData: FormData) {
  const userId = await requireUserId();
  await prisma.smsImport.updateMany({ where: { id: String(formData.get("id") ?? ""), userId }, data: { status: "IGNORED" } });
  refresh();
}

/** Back to "To review" (from Ignored). */
export async function restoreSms(formData: FormData) {
  const userId = await requireUserId();
  await prisma.smsImport.updateMany({
    where: { id: String(formData.get("id") ?? ""), userId, status: "IGNORED" },
    data: { status: "PENDING" },
  });
  refresh();
}

export async function deleteSms(formData: FormData) {
  const userId = await requireUserId();
  await prisma.smsImport.deleteMany({ where: { id: String(formData.get("id") ?? ""), userId, status: { in: ["IGNORED", "PENDING"] } } });
  refresh();
}

/** Adds every reviewed-as-missing SMS (those with no likely match) using the guessed category and account. */
export async function addAllMissing() {
  const userId = await requireUserId();
  const pending = await prisma.smsImport.findMany({ where: { userId, status: "PENDING", matchId: null }, orderBy: { date: "asc" }, take: 200 });
  for (const s of pending) await addOne(userId, s.id);
  refresh();
}

export type PasteState = { ok: boolean; ts: number; message: string } | undefined;

export async function importPastedSms(_prev: PasteState, formData: FormData): Promise<PasteState> {
  const userId = await requireUserId();
  const messages = splitMessages(String(formData.get("text") ?? "")).slice(0, 200);
  if (messages.length === 0) return { ok: false, ts: Date.now(), message: "Paste at least one message." };
  const counts = { added_to_review: 0, already_imported: 0, not_a_bank_sms: 0 };
  for (const m of messages) counts[await ingestSms(userId, m)]++;
  refresh();
  const parts = [
    `${counts.added_to_review} added to review`,
    counts.already_imported ? `${counts.already_imported} already imported` : "",
    counts.not_a_bank_sms ? `${counts.not_a_bank_sms} skipped (not a bank transaction)` : "",
  ].filter(Boolean);
  return { ok: counts.added_to_review > 0, ts: Date.now(), message: parts.join(" · ") + "." };
}

export type KeyState = { key?: string; ts: number } | undefined;

/** Creates a new private key for the forwarding app. The old key stops working. */
export async function createSmsKey(_prev: KeyState): Promise<KeyState> {
  const userId = await requireUserId();
  const key = `et_${randomBytes(24).toString("base64url")}`;
  await prisma.user.update({ where: { id: userId }, data: { smsKeyHash: hashKey(key) } });
  revalidatePath("/sms");
  return { key, ts: Date.now() };
}

export async function removeSmsKey() {
  const userId = await requireUserId();
  await prisma.user.update({ where: { id: userId }, data: { smsKeyHash: null } });
  revalidatePath("/sms");
}
