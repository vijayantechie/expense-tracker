import { endOfMonth, startOfMonth } from "date-fns";
import { prisma } from "@/lib/prisma";
import { formatMoney, toNumber } from "@/lib/format";

/**
 * After an expense is saved: create in-app notifications when
 * - it pushes its category past the budget's alert level (80 / 90 / 100%), or
 * - it is a large single expense (Settings → Notifications).
 */
export async function checkExpenseAlerts(params: { userId: string; categoryId: string; amount: number; date: Date }) {
  const { userId, categoryId, amount, date } = params;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { currency: true, locale: true, notifyBudget: true, notifyLarge: true, largeExpenseLimit: true },
  });
  if (!user) return;
  const money = (v: number) => formatMoney(v, user.currency, user.locale);
  const notes: string[] = [];

  if (user.notifyLarge && amount >= toNumber(user.largeExpenseLimit)) {
    notes.push(`Large expense: ${money(amount)} was just recorded.`);
  }

  if (user.notifyBudget) {
    const budget = await prisma.budget.findUnique({ where: { categoryId }, include: { category: true } });
    // Only for the current month's budget
    if (budget && budget.userId === userId && date >= startOfMonth(new Date()) && date <= endOfMonth(new Date())) {
      const agg = await prisma.transaction.aggregate({
        where: { userId, categoryId, type: "EXPENSE", date: { gte: startOfMonth(date), lte: endOfMonth(date) } },
        _sum: { amount: true },
      });
      const after = toNumber(agg._sum.amount);
      const before = after - amount;
      const limit = toNumber(budget.amount);
      const level = (budget.alertAt / 100) * limit;
      if (limit > 0 && before < level && after >= level) {
        const p = Math.round((after / limit) * 100);
        notes.push(
          p >= 100
            ? `${budget.category.name} budget reached: ${money(after)} of ${money(limit)}.`
            : `${budget.category.name} is at ${p}% of its budget (${money(limit - after)} left).`,
        );
      }
    }
  }

  if (notes.length) await prisma.notification.createMany({ data: notes.map((text) => ({ userId, text })) });
}
