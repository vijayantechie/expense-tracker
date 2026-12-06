import type { Metadata } from "next";
import Link from "next/link";
import { addMonths, endOfMonth, format, getDate, getDaysInMonth, isSameMonth, startOfMonth, subMonths } from "date-fns";
import { CalendarDays, TriangleAlert } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatMoney, percent, toNumber } from "@/lib/format";
import { Card, PageHeader, cn } from "@/components/ui";
import { CategoryIcon } from "@/components/category-icon";
import { BudgetDialog } from "@/components/budgets/budget-dialog";

export const metadata: Metadata = { title: "Budgets" };

function parseMonth(v: string | undefined, now: Date) {
  if (v && /^\d{4}-\d{2}$/.test(v)) {
    const [y, m] = v.split("-").map(Number);
    if (m >= 1 && m <= 12) return new Date(y, m - 1, 15);
  }
  return now;
}

export default async function BudgetsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const money = (v: number) => formatMoney(v, user.currency, user.locale);

  const now = new Date();
  const month = parseMonth(sp.month, now);
  const start = startOfMonth(month);
  const end = endOfMonth(month);
  const prevStart = startOfMonth(subMonths(month, 1));
  const prevEnd = endOfMonth(subMonths(month, 1));
  const avgStart = startOfMonth(subMonths(month, 3));

  const [budgets, expenseCats, spent, prevSpent, last3] = await Promise.all([
    prisma.budget.findMany({ where: { userId: user.id }, include: { category: true } }),
    prisma.category.findMany({ where: { userId: user.id, type: "EXPENSE", isSystem: false }, orderBy: { name: "asc" } }),
    prisma.transaction.groupBy({
      by: ["categoryId"],
      where: { userId: user.id, type: "EXPENSE", date: { gte: start, lte: end } },
      _sum: { amount: true },
    }),
    prisma.transaction.groupBy({
      by: ["categoryId"],
      where: { userId: user.id, type: "EXPENSE", date: { gte: prevStart, lte: prevEnd } },
      _sum: { amount: true },
    }),
    prisma.transaction.groupBy({
      by: ["categoryId"],
      where: { userId: user.id, type: "EXPENSE", date: { gte: avgStart, lte: prevEnd } },
      _sum: { amount: true },
    }),
  ]);

  const get = (rows: typeof spent, id: string) => toNumber(rows.find((r) => r.categoryId === id)?._sum.amount);
  const avg = (id: string) => money(Math.round(get(last3, id) / 3));

  // Each budget's limit for this month (plus last month's leftover when "carry over" is on)
  const rows = budgets
    .map((b) => {
      const base = toNumber(b.amount);
      const carry = b.rollover ? Math.max(0, base - get(prevSpent, b.categoryId)) : 0;
      const limit = base + carry;
      const used = get(spent, b.categoryId);
      const p = percent(used, limit);
      return { b, base, carry, limit, used, p };
    })
    .sort((a, z) => z.p - a.p);

  const totalLimit = rows.reduce((a, r) => a + r.limit, 0);
  const totalUsed = rows.reduce((a, r) => a + r.used, 0);
  const totalP = percent(totalUsed, totalLimit);

  const days = getDaysInMonth(month);
  const isCurrent = isSameMonth(month, now);
  const isPast = end < now;
  const dayNow = isCurrent ? getDate(now) : isPast ? days : 0;
  const monthPassed = Math.round((dayNow / days) * 100);
  const daysLeft = isCurrent ? days - dayNow + 1 : isPast ? 0 : days;
  const left = Math.max(0, totalLimit - totalUsed);
  const perDay = daysLeft > 0 ? left / daysLeft : 0;
  const aheadOfPace = isCurrent && totalP > monthPassed + 10;

  const alerts = rows.filter((r) => r.p >= r.b.alertAt);
  const budgetedIds = new Set(budgets.map((b) => b.categoryId));
  const unbudgeted = expenseCats.filter((c) => !budgetedIds.has(c.id));
  const unbudgetedSpent = unbudgeted.reduce((a, c) => a + get(spent, c.id), 0);

  const monthLink = (d: Date) => `/budgets?month=${format(d, "yyyy-MM")}`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Budgets"
        subtitle="Set a limit for each category and see how much is left."
        actions={
          <>
            <div className="flex items-center gap-1.5">
              <Link href={monthLink(subMonths(month, 1))} aria-label="Previous month" className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-200">
                ‹
              </Link>
              <span className="flex h-10 items-center gap-2 rounded-lg border border-neutral-200 px-3.5 text-sm font-medium">
                <CalendarDays size={16} aria-hidden /> {format(month, "MMMM yyyy")}
              </span>
              <Link href={monthLink(addMonths(month, 1))} aria-label="Next month" className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-200">
                ›
              </Link>
            </div>
            <BudgetDialog trigger="new" choices={unbudgeted.map((c) => ({ id: c.id, name: c.name, average: avg(c.id) }))} />
          </>
        }
      />

      {rows.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 px-6 py-14 text-center">
          <p className="font-semibold">No budgets yet</p>
          <p className="max-w-sm text-sm text-neutral-500">
            Pick a category and set a monthly limit. You&apos;ll see how much is left and get a warning before you overspend.
          </p>
          <div className="mt-2">
            <BudgetDialog trigger="new" choices={unbudgeted.map((c) => ({ id: c.id, name: c.name, average: avg(c.id) }))} />
          </div>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap gap-4">
            <Card className="flex min-w-0 flex-[2_1_480px] flex-col gap-4 p-5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div className="text-sm text-neutral-600">Spent {isCurrent ? "this month" : `in ${format(month, "MMMM")}`}</div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-[28px] font-bold tracking-tight md:text-[32px]">{money(totalUsed)}</span>
                    <span className="text-[15px] text-neutral-500">of {money(totalLimit)} budget</span>
                  </div>
                </div>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[13px] font-semibold",
                    totalP >= 90 ? "bg-red-100 text-red-700" : totalP >= 80 ? "bg-amber-100 text-amber-700" : "bg-primary/10 text-primary",
                  )}
                >
                  {totalP}% used
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="relative h-3 rounded-full bg-neutral-100">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, totalP)}%` }} />
                  {isCurrent && (
                    <div aria-hidden className="absolute -top-1.5 -bottom-1.5 w-0.5 rounded bg-neutral-950" style={{ left: `${monthPassed}%` }} />
                  )}
                </div>
                {isCurrent && (
                  <div className="relative h-4 text-xs text-neutral-600">
                    <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${Math.min(88, Math.max(12, monthPassed))}%` }}>
                      Today · day {dayNow} of {days}
                    </span>
                  </div>
                )}
              </div>

              {aheadOfPace && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900">
                  <TriangleAlert size={18} className="shrink-0" aria-hidden />
                  <span>
                    You&apos;ve used {totalP}% of your budget, but only {monthPassed}% of the month has passed. Go easy for the rest of the month.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <Mini label="Left to spend" value={money(left)} />
                <Mini label="Days left" value={String(daysLeft)} />
                <Mini label="Safe to spend" value={daysLeft > 0 ? `${money(Math.floor(perDay))}` : "—"} suffix={daysLeft > 0 ? "/ day" : undefined} />
              </div>
            </Card>

            <Card className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Alerts</h2>
                {alerts.length > 0 && (
                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">{alerts.length}</span>
                )}
              </div>
              {alerts.length === 0 ? (
                <p className="text-sm text-neutral-500">All budgets are under their alert level. Nice.</p>
              ) : (
                alerts.map((r) => {
                  const red = r.p >= 90;
                  return (
                    <div key={r.b.id} className={cn("flex gap-2.5 rounded-xl p-3", red ? "bg-red-50" : "bg-amber-50")}>
                      <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", red ? "bg-red-600" : "bg-amber-600")} />
                      <div className="text-[13px]">
                        <div className="font-semibold">
                          {r.b.category.name} {r.p >= 100 ? "reached its limit" : `is at ${r.p}%`}
                        </div>
                        <div className="mt-0.5 text-neutral-600">
                          {money(r.used)} of {money(r.limit)}
                          {r.p < 100 && daysLeft > 0 ? ` · ${money(Math.max(0, r.limit - r.used))} left for ${daysLeft} days` : ""}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </Card>
          </div>

          <Card className="flex flex-col">
            <div className="flex items-center justify-between px-5 py-4">
              <div>
                <h2 className="font-semibold">Category budgets</h2>
                <p className="text-[13px] text-neutral-500">Sorted by how much is used</p>
              </div>
              <span className="text-[13px] text-neutral-600">
                {rows.length} budget{rows.length === 1 ? "" : "s"}
              </span>
            </div>
            {rows.map(({ b, base, carry, limit, used, p }) => {
              const [status, pill, bar] =
                p >= 100
                  ? ["Limit reached", "bg-red-100 text-red-700", "#dc2626"]
                  : p >= 90
                    ? ["Almost at limit", "bg-red-100 text-red-700", "#dc2626"]
                    : p >= 80
                      ? ["Near limit", "bg-amber-100 text-amber-700", "#d97706"]
                      : ["On track", "bg-primary/10 text-primary", "#650086"];
              return (
                <div key={b.id} className="flex flex-wrap items-center gap-4 border-t border-neutral-100 px-5 py-4">
                  <div className="flex w-[200px] items-center gap-3">
                    <CategoryIcon icon={b.category.icon} color={b.category.color} size={40} />
                    <div>
                      <div className="font-semibold">{b.category.name}</div>
                      <div className="text-xs text-neutral-500">
                        Limit {money(base)}
                        {carry > 0 ? ` + ${money(carry)} carried` : ""}
                      </div>
                    </div>
                  </div>
                  <div className="flex min-w-[220px] flex-1 flex-col gap-1.5">
                    <div className="flex justify-between text-[13px]">
                      <span>
                        <strong>{money(used)}</strong> <span className="text-neutral-500">spent</span>
                      </span>
                      <span className="text-neutral-600">{p >= 100 ? "Nothing left" : `${money(limit - used)} left · ${p}%`}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-neutral-100">
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, p)}%`, backgroundColor: bar }} />
                    </div>
                  </div>
                  <span className={cn("min-w-24 rounded-full px-2.5 py-1 text-center text-xs font-semibold whitespace-nowrap", pill)}>{status}</span>
                  <BudgetDialog
                    trigger="edit"
                    target={{
                      categoryId: b.categoryId,
                      name: b.category.name,
                      amount: base,
                      alertAt: b.alertAt,
                      rollover: b.rollover,
                      average: avg(b.categoryId),
                    }}
                  />
                </div>
              );
            })}
          </Card>
        </>
      )}

      {unbudgeted.length > 0 && (
        <section className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-neutral-300 px-5 py-4">
          <div className="min-w-[220px] flex-1">
            <div className="text-sm font-semibold">No budget yet</div>
            <div className="text-[13px] text-neutral-500">
              You spent {money(unbudgetedSpent)} in these categories {isCurrent ? "this month" : `in ${format(month, "MMMM")}`}.
            </div>
          </div>
          {unbudgeted.map((c) => (
            <BudgetDialog
              key={c.id}
              trigger="chip"
              target={{ categoryId: c.id, name: c.name, amount: null, alertAt: 80, rollover: false, average: avg(c.id) }}
            />
          ))}
        </section>
      )}
    </div>
  );
}

function Mini({ label, value, suffix }: { label: string; value: string; suffix?: string }) {
  return (
    <div className="rounded-xl bg-neutral-50 p-3">
      <div className="text-xs text-neutral-500">{label}</div>
      <div className="mt-0.5 text-base font-bold md:text-lg">
        {value} {suffix && <span className="text-xs font-medium text-neutral-500">{suffix}</span>}
      </div>
    </div>
  );
}
