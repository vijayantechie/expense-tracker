import { prisma } from "@/lib/prisma";
import { advance } from "@/lib/recurring";
import { formatMoney } from "@/lib/format";

/**
 * Adds every recurring item that is due (or overdue) up to today.
 * - AUTO items become real transactions on their own date.
 * - REMIND items create a notification instead.
 * Safe to run many times: each step moves nextDate forward with a check on its old value,
 * so two runs at the same moment can't add the same item twice.
 * Called by the daily Vercel Cron job and when a user opens the app.
 */
export async function processDueRecurring(userId?: string) {
  const endOfToday = new Date();
  endOfToday.setUTCHours(23, 59, 59, 999);

  const due = await prisma.recurring.findMany({
    where: { active: true, nextDate: { lte: endOfToday }, ...(userId && { userId }) },
    include: { user: { select: { currency: true, locale: true, notifyBills: true } } },
    take: 500,
  });

  let added = 0;
  for (const rule of due) {
    let date = rule.nextDate;
    for (let i = 0; i < 60 && date <= endOfToday; i++) {
      const finished = rule.endDate !== null && date > rule.endDate;
      if (finished) {
        await prisma.recurring.updateMany({ where: { id: rule.id, nextDate: date }, data: { active: false } });
        break;
      }
      const next = advance(date, rule.frequency);
      // Claim this occurrence: only one run can move nextDate from `date` to `next`.
      const claimed = await prisma.recurring.updateMany({
        where: { id: rule.id, nextDate: date, active: true },
        data: { nextDate: next, ...(rule.endDate && next > rule.endDate ? { active: false } : {}) },
      });
      if (claimed.count === 0) break; // another run got here first

      if (rule.mode === "AUTO") {
        await prisma.transaction.create({
          data: {
            userId: rule.userId,
            type: rule.type,
            amount: rule.amount,
            date,
            note: rule.name,
            categoryId: rule.categoryId,
            walletId: rule.walletId,
            recurringId: rule.id,
          },
        });
        added++;
      } else if (rule.user.notifyBills) {
        const amount = formatMoney(rule.amount.toString(), rule.user.currency, rule.user.locale);
        await prisma.notification.create({
          data: { userId: rule.userId, text: `${rule.name} (${amount}) is due today. Add it on the Transactions page once paid.` },
        });
      }
      date = next;
    }
  }
  return { rules: due.length, added };
}
