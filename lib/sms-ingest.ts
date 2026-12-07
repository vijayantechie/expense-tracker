import { createHash } from "node:crypto";
import { addDays } from "date-fns";
import { prisma } from "@/lib/prisma";
import { formatMoney, fromDateInput } from "@/lib/format";
import { parseBankSms } from "@/lib/sms-parser";

const TIME_ZONE = process.env.APP_TIME_ZONE || "Asia/Kolkata";

/** Merchant name → short keyword used to remember its category ("Swiggy Instamart" → "swiggy instamart"). */
export function merchantKeyword(merchant: string | null | undefined) {
  if (!merchant) return null;
  const k = merchant.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().split(" ").slice(0, 2).join(" ");
  return k.length >= 2 ? k : null;
}

// First guess when the user hasn't taught the app a merchant yet. Values are default category names.
const DEFAULT_GUESSES: [RegExp, string][] = [
  [/swiggy|zomato|instamart|blinkit|zepto|bigbasket|dunzo|dmart|restaurant|cafe|food|hotel|bakery|kitchen|pizza|domino|mcdonald|kfc|starbucks|grocer|kirana|milk/, "Food"],
  [/uber|ola|rapido|metro|irctc|railway|redbus|petrol|fuel|hpcl|bpcl|indian oil|iocl|fastag|parking|toll|airline|indigo|makemytrip|cab/, "Transport"],
  [/amazon|flipkart|myntra|ajio|meesho|nykaa|tata cliq|croma|reliance digital|decathlon|ikea|mall|store|mart|shop/, "Shopping"],
  [/electric|bescom|tneb|msedcl|power|water|gas|airtel|jio|vodafone|\bvi\b|bsnl|recharge|broadband|fibernet|act fiber|dth|tata play|insurance|lic|bill/, "Bills"],
  [/rent|landlord|nobroker|house|society|maintenance/, "Rent"],
  [/netflix|prime video|hotstar|spotify|youtube|bookmyshow|pvr|inox|movie|game/, "Entertainment"],
  [/pharm|apollo|medplus|1mg|pharmeasy|hospital|clinic|doctor|diagnostic|lab|health/, "Health"],
  [/school|college|university|course|udemy|coursera|byju|unacademy|fees|tuition|book/, "Education"],
];
const INCOME_GUESSES: [RegExp, string][] = [
  [/salary|payroll|technolog|pvt|ltd|limited|solutions|services|neft from/, "Salary"],
  [/interest|int\.? pd|int credit|dividend/, "Interest"],
];

/** Picks a category for an SMS: what the user taught for this merchant, else a sensible default. */
export async function guessCategoryId(userId: string, type: "INCOME" | "EXPENSE", merchant: string | null, raw: string) {
  const categories = await prisma.category.findMany({ where: { userId, type, isSystem: false }, select: { id: true, name: true } });
  const byName = (name: string) => categories.find((c) => c.name.toLowerCase() === name.toLowerCase())?.id;

  const keyword = merchantKeyword(merchant);
  if (keyword) {
    const rule = await prisma.merchantRule.findUnique({ where: { userId_keyword: { userId, keyword } } });
    if (rule && categories.some((c) => c.id === rule.categoryId)) return rule.categoryId;
  }
  const text = `${merchant ?? ""} ${raw}`.toLowerCase();
  for (const [re, name] of type === "EXPENSE" ? DEFAULT_GUESSES : INCOME_GUESSES) {
    if (re.test(text)) {
      const id = byName(name);
      if (id) return id;
    }
  }
  return byName(type === "EXPENSE" ? "Other" : "Other income") ?? categories[0]?.id ?? null;
}

/** Finds an existing transaction that is probably the same one: same type and amount, within ±2 days. */
export async function findMatch(userId: string, p: { type: "INCOME" | "EXPENSE"; amount: number; date: Date; last4: string | null }) {
  const candidates = await prisma.transaction.findMany({
    where: {
      userId,
      type: p.type,
      amount: p.amount,
      date: { gte: addDays(p.date, -2), lte: addDays(p.date, 2) },
      smsImports: { none: {} }, // not already linked to another SMS
    },
    include: { wallet: { select: { last4: true } } },
    take: 10,
  });
  if (candidates.length === 0) return null;
  // Prefer the same account, then the closest date
  const score = (t: (typeof candidates)[number]) =>
    (p.last4 && t.wallet?.last4 === p.last4 ? 0 : 1) * 1000 + Math.abs(t.date.getTime() - p.date.getTime()) / 86_400_000;
  return candidates.sort((a, b) => score(a) - score(b))[0];
}

export type IngestResult = "added_to_review" | "already_imported" | "not_a_bank_sms";

/** Reads one SMS and, if it's a bank transaction, puts it in the review list with a suggested match. */
export async function ingestSms(userId: string, raw: string, sender?: string | null, notify = false): Promise<IngestResult> {
  const text = raw.trim().slice(0, 1000);
  const parsed = parseBankSms(text);
  if (!parsed) return "not_a_bank_sms";

  const rawHash = createHash("sha256").update(text.replace(/\s+/g, " ").toLowerCase()).digest("hex");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
  const date = fromDateInput(parsed.date && parsed.date <= today ? parsed.date : today);

  // Same SMS again, or same bank reference number → it's a repeat
  const repeat = await prisma.smsImport.findFirst({
    where: { userId, OR: [{ rawHash }, ...(parsed.refNo ? [{ refNo: parsed.refNo }] : [])] },
    select: { id: true },
  });
  if (repeat) return "already_imported";

  const match = await findMatch(userId, { type: parsed.type, amount: parsed.amount, date, last4: parsed.last4 });
  try {
    await prisma.smsImport.create({
      data: {
        userId,
        rawHash,
        raw: text,
        sender: sender?.slice(0, 40) || null,
        type: parsed.type,
        amount: parsed.amount,
        date,
        merchant: parsed.merchant,
        last4: parsed.last4,
        refNo: parsed.refNo,
        matchId: match?.id ?? null,
      },
    });
  } catch {
    return "already_imported"; // two copies arrived at the same moment
  }

  if (notify) {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { currency: true, locale: true } });
    const amount = formatMoney(parsed.amount, user?.currency, user?.locale);
    await prisma.notification.create({
      data: {
        userId,
        text: `Bank SMS: ${parsed.type === "EXPENSE" ? "−" : "+"}${amount}${parsed.merchant ? ` · ${parsed.merchant}` : ""}. ${
          match ? "Looks already recorded — review to merge." : "Not in your tracker yet — review to add."
        }`,
      },
    });
  }
  return "added_to_review";
}

export function hashKey(key: string) {
  return createHash("sha256").update(key).digest("hex");
}
