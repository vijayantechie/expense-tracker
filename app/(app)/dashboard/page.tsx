import type { Metadata } from "next";
import Link from "next/link";
import { endOfMonth, format, startOfMonth, subMonths } from "date-fns";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatDay, formatMoney, formatSigned, percent, toNumber } from "@/lib/format";
import { Card, PageHeader, buttonClass, cn } from "@/components/ui";
import { CategoryIcon } from "@/components/category-icon";

export const metadata: Metadata = { title: "Dashboard" };

const CHART_COLORS = ["#650086", "#14b8a6", "#fb923c", "#38bdf8", "#f472b6", "#a3a3a3"];

export default async function DashboardPage() {
  const user = await requireUser();
  const money = (v: number) => formatMoney(v, user.currency, user.locale);

  const now = new Date();
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);
  const lastStart = startOfMonth(subMonths(now, 1));
  const lastEnd = endOfMonth(subMonths(now, 1));
  const sixStart = startOfMonth(subMonths(now, 5));

  const [allTime, thisMonth, lastMonth, history, byCategory, recent, budgets] = await Promise.all([
    prisma.transaction.groupBy({ by: ["type"], where: { userId: user.id }, _sum: { amount: true } }),
    prisma.transaction.groupBy({
      by: ["type"],
      where: { userId: user.id, date: { gte: monthStart, lte: monthEnd }, category: { isSystem: false } },
      _sum: { amount: true },
    }),
    prisma.transaction.groupBy({
      by: ["type"],
      where: { userId: user.id, date: { gte: lastStart, lte: lastEnd }, category: { isSystem: false } },
      _sum: { amount: true },
    }),
    prisma.transaction.findMany({
      where: { userId: user.id, date: { gte: sixStart, lte: monthEnd }, category: { isSystem: false } },
      select: { type: true, amount: true, date: true },
    }),
    prisma.transaction.groupBy({
      by: ["categoryId"],
      where: { userId: user.id, type: "EXPENSE", date: { gte: monthStart, lte: monthEnd } },
      _sum: { amount: true },
      orderBy: { _sum: { amount: "desc" } },
    }),
    prisma.transaction.findMany({
      where: { userId: user.id },
      include: { category: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 6,
    }),
    prisma.budget.findMany({ where: { userId: user.id }, include: { category: true } }),
  ]);

  type Totals = { type: string; _sum: { amount: Parameters<typeof toNumber>[0] } }[];
  const sum = (rows: Totals, type: string) => toNumber(rows.find((r) => r.type === type)?._sum.amount);

  const balance = sum(allTime, "INCOME") - sum(allTime, "EXPENSE");
  const income = sum(thisMonth, "INCOME");
  const expense = sum(thisMonth, "EXPENSE");
  const savings = income - expense;
  const opening = balance - savings;
  const lastIncome = sum(lastMonth, "INCOME");
  const lastExpense = sum(lastMonth, "EXPENSE");
  const change = (now: number, before: number) => (before ? Math.round(((now - before) / before) * 100) : null);

  // 6-month chart buckets
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = subMonths(now, 5 - i);
    return { key: format(d, "yyyy-MM"), label: format(d, "MMM"), income: 0, expense: 0 };
  });
  for (const t of history) {
    const m = months.find((x) => x.key === format(t.date, "yyyy-MM"));
    if (m) m[t.type === "INCOME" ? "income" : "expense"] += toNumber(t.amount);
  }
  const chartMax = Math.max(1, ...months.flatMap((m) => [m.income, m.expense]));

  // Category donut (top 5 + "Other")
  const catIds = byCategory.map((c) => c.categoryId);
  const cats = await prisma.category.findMany({ where: { id: { in: catIds } } });
  const slices = byCategory.map((c, i) => {
    const cat = cats.find((x) => x.id === c.categoryId);
    return { name: cat?.name ?? "Other", value: toNumber(c._sum.amount), color: i < 5 ? CHART_COLORS[i] : CHART_COLORS[5] };
  });
  const top = slices.slice(0, 5);
  const rest = slices.slice(5).reduce((a, s) => a + s.value, 0);
  if (rest > 0) top.push({ name: "Other", value: rest, color: CHART_COLORS[5] });
  let acc = 0;
  const gradient = top.length
    ? `conic-gradient(${top
        .map((s) => {
          const from = (acc / expense) * 100;
          acc += s.value;
          return `${s.color} ${from}% ${(acc / expense) * 100}%`;
        })
        .join(", ")})`
    : "conic-gradient(#e5e5e5 0 100%)";

  // Budgets with this month's spend
  const spentByCat = new Map(byCategory.map((c) => [c.categoryId, toNumber(c._sum.amount)]));
  const budgetRows = budgets
    .map((b) => {
      const limit = toNumber(b.amount);
      const spent = spentByCat.get(b.categoryId) ?? 0;
      return { name: b.category.name, limit, spent, p: percent(spent, limit) };
    })
    .sort((a, b) => b.p - a.p)
    .slice(0, 4);

  const incomeChange = change(income, lastIncome);
  const expenseChange = change(expense, lastExpense);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Dashboard"
        subtitle={`Your money for ${format(now, "MMMM yyyy")} at a glance.`}
        actions={
          <Link href="/transactions?new=1" className={buttonClass("primary", "h-9 px-3.5")}>
            + Add Transaction
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total balance" value={money(balance)} note={`Opening ${money(opening)} + ${money(savings)} this month`} />
        <Stat
          label="Income"
          value={money(income)}
          valueClass="text-income"
          note={incomeChange === null ? "This month" : `${incomeChange >= 0 ? "+" : ""}${incomeChange}% vs last month`}
        />
        <Stat
          label="Expenses"
          value={money(expense)}
          valueClass="text-expense"
          note={expenseChange === null ? "This month" : `${expenseChange >= 0 ? "+" : ""}${expenseChange}% vs last month`}
        />
        <Stat label="Savings" value={money(savings)} note={income ? `${percent(savings, income)}% of income kept` : "Income − expenses"} />
      </div>

      <div className="flex flex-wrap gap-3">
        <Card className="flex min-w-0 flex-[2_1_480px] flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold">Income vs Expense</h2>
              <p className="text-[13px] text-neutral-500">Last 6 months</p>
            </div>
            <Legend />
          </div>
          <div
            role="img"
            aria-label="Bar chart of monthly income and expense for the last 6 months"
            className="flex h-[150px] items-end justify-around border-b border-neutral-200"
          >
            {months.map((m) => (
              <div key={m.key} className="flex h-full items-end gap-1" title={`${m.label}: income ${money(m.income)}, expense ${money(m.expense)}`}>
                <div className="w-2.5 rounded-t bg-chart-income sm:w-4" style={{ height: `${Math.max(m.income ? 2 : 0, (m.income / chartMax) * 140)}px` }} />
                <div className="w-2.5 rounded-t bg-chart-expense sm:w-4" style={{ height: `${Math.max(m.expense ? 2 : 0, (m.expense / chartMax) * 140)}px` }} />
              </div>
            ))}
          </div>
          <div className="-mt-1.5 flex justify-around text-[11px] text-neutral-500">
            {months.map((m) => (
              <span key={m.key}>{m.label}</span>
            ))}
          </div>
        </Card>

        <Card className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 p-4">
          <div>
            <h2 className="font-semibold">Spending by category</h2>
            <p className="text-[13px] text-neutral-500">{format(now, "MMMM yyyy")}</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full" style={{ background: gradient }}>
              <div className="flex h-[78px] w-[78px] flex-col items-center justify-center rounded-full bg-white">
                <span className="text-sm font-bold">{money(expense)}</span>
                <span className="text-[10px] text-neutral-500">spent</span>
              </div>
            </div>
          {top.length === 0 ? (
            <p className="flex-1 text-sm text-neutral-500">No spending this month yet.</p>
          ) : (
            <ul className="flex min-w-0 flex-1 flex-col gap-1.5">
              {top.map((s) => (
                <li key={s.name} className="flex items-center gap-2 text-[13px]">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: s.color }} />
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  <span className="text-xs text-neutral-500">{percent(s.value, expense)}%</span>
                  <span className="min-w-14 text-right font-medium">{money(s.value)}</span>
                </li>
              ))}
            </ul>
          )}
          </div>
        </Card>
      </div>

      <div className="flex flex-wrap gap-3">
        <Card className="flex min-w-0 flex-[2_1_480px] flex-col">
          <div className="flex items-center justify-between px-4 py-3">
            <h2 className="font-semibold">Recent transactions</h2>
            <Link href="/transactions" className="text-[13px] font-medium text-primary hover:underline">
              View all
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="px-4 pb-6 text-sm text-neutral-500">Nothing yet. Add your first transaction to get started.</p>
          ) : (
            <ul>
              {recent.map((t) => (
                <li key={t.id} className="flex items-center gap-3 border-t border-neutral-100 px-4 py-2">
                  <CategoryIcon icon={t.category.icon} color={t.category.color} size={30} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{t.note || t.category.name}</div>
                    <div className="text-xs text-neutral-500">
                      {t.category.name} · {formatDay(t.date)}
                    </div>
                  </div>
                  <span className={cn("text-sm font-semibold whitespace-nowrap", t.type === "INCOME" ? "text-income" : "text-expense")}>
                    {formatSigned(t.amount, t.type, user.currency, user.locale)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Budgets</h2>
            <Link href="/budgets" className="text-[13px] font-medium text-primary hover:underline">
              Manage
            </Link>
          </div>
          {budgetRows.length === 0 ? (
            <p className="text-sm text-neutral-500">No budgets yet. Set limits on the Budgets page.</p>
          ) : (
            budgetRows.map((b) => {
              const color = b.p >= 90 ? "#dc2626" : b.p >= 80 ? "#d97706" : "#650086";
              return (
                <div key={b.name} className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-[13px]">
                    <span className="font-medium">{b.name}</span>
                    <span className="text-neutral-600">
                      {money(b.spent)} / {money(b.limit)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-neutral-100">
                    <div className="h-full rounded-full" style={{ width: `${Math.min(100, b.p)}%`, backgroundColor: color }} />
                  </div>
                  <span className={cn("text-xs", b.p >= 80 ? "text-red-700" : "text-neutral-500")}>
                    {b.p >= 80 ? `${b.p}% used — close to limit` : `${b.p}% used · ${money(b.limit - b.spent)} left`}
                  </span>
                </div>
              );
            })
          )}
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value, note, valueClass }: { label: string; value: string; note: string; valueClass?: string }) {
  return (
    <Card className="flex flex-col gap-0.5 px-3.5 py-3 md:px-4">
      <span className="text-xs text-neutral-600 md:text-[13px]">{label}</span>
      <span className={cn("text-lg font-bold tracking-tight md:text-[22px]", valueClass)}>{value}</span>
      <span className="truncate text-[11px] text-neutral-500 md:text-xs">{note}</span>
    </Card>
  );
}

function Legend() {
  return (
    <div className="flex gap-4 text-[13px] text-neutral-600">
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-[3px] bg-chart-income" /> Income
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-[3px] bg-chart-expense" /> Expense
      </span>
    </div>
  );
}
