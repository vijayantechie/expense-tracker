import type { Metadata } from "next";
import Link from "next/link";
import { differenceInCalendarDays, format, min } from "date-fns";
import { BarChart3, Download, PieChart, Star, TrendingUp, type LucideIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { getDateRange, parsePeriod } from "@/lib/date-range";
import { bucketKey, makeBuckets, unitFor } from "@/lib/buckets";
import { formatMoney, percent, toDateInput, toNumber } from "@/lib/format";
import { Card, PageHeader, buttonClass, cn } from "@/components/ui";
import { PeriodFilter } from "@/components/period-filter";
import { PrintButton } from "@/components/print-button";

export const metadata: Metadata = { title: "Reports" };

type SP = { period?: string; from?: string; to?: string; group?: string };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const money = (v: number) => formatMoney(v, user.currency, user.locale);
  const weekStartsOn = user.weekStartsOn === 0 ? 0 : 1;

  const now = new Date();
  const period = sp.period ? parsePeriod(sp.period) : "year";
  const range = getDateRange(period, sp.from, sp.to, weekStartsOn, now);
  const quarterly = sp.group === "quarter";
  const unit = unitFor(period, range, quarterly);

  const inRange = { userId: user.id, date: { gte: range.start, lte: range.end }, category: { isSystem: false } };
  const inPrev = { userId: user.id, date: { gte: range.previous.start, lte: range.previous.end }, category: { isSystem: false } };

  const [txns, prevTotals, byCat, prevByCat] = await Promise.all([
    prisma.transaction.findMany({ where: inRange, select: { type: true, amount: true, date: true } }),
    prisma.transaction.groupBy({ by: ["type"], where: inPrev, _sum: { amount: true } }),
    prisma.transaction.groupBy({
      by: ["categoryId"],
      where: { ...inRange, type: "EXPENSE" },
      _sum: { amount: true },
      _count: true,
      orderBy: { _sum: { amount: "desc" } },
    }),
    prisma.transaction.groupBy({ by: ["categoryId"], where: { ...inPrev, type: "EXPENSE" }, _sum: { amount: true } }),
  ]);

  // Totals
  let income = 0;
  let expense = 0;
  for (const t of txns) {
    if (t.type === "INCOME") income += toNumber(t.amount);
    else expense += toNumber(t.amount);
  }
  const saved = income - expense;
  const rate = income > 0 ? percent(saved, income) : 0;
  const prevIncome = toNumber(prevTotals.find((t) => t.type === "INCOME")?._sum.amount);
  const prevExpense = toNumber(prevTotals.find((t) => t.type === "EXPENSE")?._sum.amount);
  const cmpLabel = period === "week" ? "last week" : period === "month" ? "last month" : period === "year" ? "last year" : "the previous period";
  const vs = (cur: number, prev: number) => {
    if (!prev) return "No data for " + cmpLabel;
    const ch = Math.round(((cur - prev) / prev) * 100);
    return `${ch >= 0 ? "+" : ""}${ch}% vs ${cmpLabel}`;
  };

  // Chart buckets
  const buckets = makeBuckets(range, unit, weekStartsOn, now);
  for (const t of txns) {
    const b = buckets.find((x) => x.key === bucketKey(t.date, unit, weekStartsOn));
    if (b) b[t.type === "INCOME" ? "income" : "expense"] += toNumber(t.amount);
  }
  const max = Math.max(1, ...buckets.flatMap((b) => [b.income, b.expense]));
  const labelEvery = Math.ceil(buckets.length / 12);
  const showNet = buckets.length <= 12;

  // Category table
  const catIds = [...new Set([...byCat.map((c) => c.categoryId), ...prevByCat.map((c) => c.categoryId)])];
  const cats = await prisma.category.findMany({ where: { id: { in: catIds } } });
  const elapsedDays = Math.max(1, differenceInCalendarDays(min([range.end, now]), range.start) + 1);
  const elapsedMonths = Math.max(1, Math.round(elapsedDays / 30.4));
  const perMonth = period === "year" || (period === "custom" && elapsedDays > 62);
  const topAmount = toNumber(byCat[0]?._sum.amount) || 1;
  const catRows = byCat.map((c) => {
    const cat = cats.find((x) => x.id === c.categoryId);
    const total = toNumber(c._sum.amount);
    const prev = toNumber(prevByCat.find((p) => p.categoryId === c.categoryId)?._sum.amount);
    return {
      id: c.categoryId,
      name: cat?.name ?? "Unknown",
      color: cat?.color ?? "#737373",
      total,
      count: c._count,
      share: percent(total, expense),
      bar: Math.round((total / topAmount) * 100),
      avg: perMonth ? `${money(total / elapsedMonths)} /mo` : `${money(total / elapsedDays)} /day`,
      trend: prev ? Math.round(((total - prev) / prev) * 100) : null,
    };
  });

  // Insights
  const active = buckets.filter((b) => !b.upcoming && (b.income || b.expense));
  const best = active.length ? active.reduce((a, b) => (b.income - b.expense > a.income - a.expense ? b : a)) : null;
  const worst = active.length ? active.reduce((a, b) => (b.expense > a.expense ? b : a)) : null;
  const grower = catRows.filter((c) => c.trend !== null && c.trend > 0).sort((a, b) => (b.trend ?? 0) - (a.trend ?? 0))[0];
  const unitWord = { day: "day", week: "week", month: "month", quarter: "quarter" }[unit];
  const insights: { label: string; value: string; note: string; icon: LucideIcon; tone: string }[] = [];
  if (best) {
    insights.push({
      label: `Best saving ${unitWord}`,
      value: `${best.label} · ${best.income - best.expense >= 0 ? "+" : "−"}${money(Math.abs(best.income - best.expense))}`,
      note: `Income ${money(best.income)}, spent ${money(best.expense)}`,
      icon: Star,
      tone: "bg-green-100 text-green-700",
    });
  }
  if (worst && worst.expense > 0) {
    insights.push({
      label: `Highest spending ${unitWord}`,
      value: `${worst.label} · ${money(worst.expense)}`,
      note: `${percent(worst.expense, expense)}% of all spending in this period`,
      icon: TrendingUp,
      tone: "bg-red-100 text-red-700",
    });
  }
  if (catRows[0]) {
    insights.push({
      label: "Top category",
      value: `${catRows[0].name} · ${catRows[0].share}%`,
      note: catRows[1] ? `${catRows[1].name} is next at ${catRows[1].share}%` : `${catRows[0].count} transactions`,
      icon: PieChart,
      tone: "bg-primary/10 text-primary",
    });
  }
  if (grower) {
    insights.push({
      label: "Fastest-growing category",
      value: `${grower.name} · ↑ ${grower.trend}%`,
      note: `Compared with ${cmpLabel}`,
      icon: TrendingUp,
      tone: "bg-sky-100 text-sky-700",
    });
  } else if (expense > 0) {
    insights.push({
      label: perMonth ? "Average monthly spend" : "Daily average",
      value: perMonth ? money(expense / elapsedMonths) : money(expense / elapsedDays),
      note: `Over ${elapsedDays} day${elapsedDays === 1 ? "" : "s"}`,
      icon: BarChart3,
      tone: "bg-sky-100 text-sky-700",
    });
  }

  const exportParams = new URLSearchParams({ period });
  if (period === "custom") {
    exportParams.set("from", sp.from ?? toDateInput(range.start));
    exportParams.set("to", sp.to ?? toDateInput(range.end));
  }

  const groupLink = (g?: string) => {
    const p = new URLSearchParams({ period });
    if (g) p.set("group", g);
    return `/reports?${p}`;
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Reports"
        subtitle="See where your money went, for any period."
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            <PrintButton />
            <a href={`/api/export?${exportParams}`} className={buttonClass("primary")}>
              <Download size={16} aria-hidden /> Export CSV
            </a>
          </div>
        }
      />

      <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 print:hidden">
        <PeriodFilter
          basePath="/reports"
          period={period}
          label={range.label}
          from={sp.from ?? toDateInput(range.start)}
          to={sp.to ?? toDateInput(range.end)}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Kpi label={`Total income · ${range.label}`} value={money(income)} note={vs(income, prevIncome)} className="text-income" />
        <Kpi label={`Total expenses · ${range.label}`} value={money(expense)} note={vs(expense, prevExpense)} className="text-expense" />
        <Kpi label="Total saved" value={money(saved)} note={saved >= 0 ? "Income minus expenses" : "You spent more than you earned"} />
        <Kpi label="Savings rate" value={`${rate}%`} note="of income kept" className="text-primary" />
      </div>

      <Card className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Income vs Expense</h2>
            <p className="text-[13px] text-neutral-500">
              Grouped by {unitWord} · {range.label}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex gap-4 text-[13px] text-neutral-600">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-chart-income" /> Income
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-chart-expense" /> Expense
              </span>
            </div>
            {period === "year" && (
              <div role="group" aria-label="Group by" className="flex rounded-lg bg-neutral-100 p-[3px]">
                {[
                  [undefined, "Monthly"],
                  ["quarter", "Quarterly"],
                ].map(([g, label]) => (
                  <Link
                    key={label}
                    href={groupLink(g)}
                    className={cn(
                      "flex h-8 items-center rounded-md px-3.5 text-[13px] font-medium",
                      (g === "quarter") === quarterly ? "bg-primary text-white" : "text-neutral-600",
                    )}
                  >
                    {label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div
          role="img"
          aria-label={`Bar chart of income and expense by ${unitWord}, ${range.label}`}
          className="flex h-[220px] items-end gap-1 border-b border-neutral-200"
          style={{ backgroundImage: "linear-gradient(#f0f0f0 1px, transparent 1px)", backgroundSize: "100% 55px" }}
        >
          {buckets.map((b) => (
            <div
              key={b.key}
              className="flex h-full flex-1 items-end justify-center gap-[2px]"
              title={b.upcoming ? `${b.label}: not here yet` : `${b.label}: income ${money(b.income)}, expense ${money(b.expense)}`}
            >
              {b.upcoming ? (
                <div className="h-full w-[70%] max-w-12 rounded-t-md border-[1.5px] border-b-0 border-dashed border-neutral-200" />
              ) : (
                <>
                  <div className="w-[40%] max-w-5 rounded-t bg-chart-income" style={{ height: `${(b.income / max) * 210}px` }} />
                  <div className="w-[40%] max-w-5 rounded-t bg-chart-expense" style={{ height: `${(b.expense / max) * 210}px` }} />
                </>
              )}
            </div>
          ))}
        </div>
        <div className="-mt-2 flex gap-1">
          {buckets.map((b, i) => {
            const net = b.income - b.expense;
            return (
              <div key={b.key} className="flex min-w-0 flex-1 flex-col items-center gap-0.5">
                <span className="truncate text-xs text-neutral-600">{i % labelEvery === 0 ? b.label : ""}</span>
                {showNet && (
                  <span
                    className={cn(
                      "hidden text-[11px] font-semibold sm:block",
                      b.upcoming || net === 0 ? "text-neutral-400" : net < 0 ? "text-red-600" : "text-green-700",
                    )}
                  >
                    {b.upcoming ? "upcoming" : net === 0 ? "₹0" : `${net < 0 ? "−" : "+"}${money(Math.abs(net))}`}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {showNet && <p className="hidden text-xs text-neutral-500 sm:block">Number under each bar = money saved in that {unitWord}.</p>}
      </Card>

      <div className="flex flex-wrap gap-4">
        <Card className="flex min-w-0 flex-[2_1_480px] flex-col">
          <div className="px-5 py-4">
            <h2 className="font-semibold">Spending by category</h2>
            <p className="text-[13px] text-neutral-500">{range.label}</p>
          </div>
          {catRows.length === 0 ? (
            <p className="px-5 pb-8 text-sm text-neutral-500">No spending in this period.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-sm">
                <thead>
                  <tr className="bg-neutral-50 text-left text-xs text-neutral-500">
                    <th className="px-5 py-2.5 font-medium">Category</th>
                    <th className="w-[34%] px-2.5 py-2.5 font-medium">Share of spending</th>
                    <th className="px-2.5 py-2.5 text-right font-medium">Average</th>
                    <th className="px-2.5 py-2.5 text-right font-medium">vs {cmpLabel}</th>
                    <th className="px-5 py-2.5 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {catRows.map((c) => (
                    <tr key={c.id} className="border-t border-neutral-100">
                      <td className="px-5 py-3">
                        <span className="flex items-center gap-2 font-medium">
                          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: c.color }} />
                          {c.name}
                        </span>
                      </td>
                      <td className="px-2.5 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-100">
                            <div className="h-full rounded-full" style={{ width: `${c.bar}%`, backgroundColor: c.color }} />
                          </div>
                          <span className="w-9 text-right text-xs text-neutral-600">{c.share}%</span>
                        </div>
                      </td>
                      <td className="px-2.5 py-3 text-right text-neutral-600 whitespace-nowrap">{c.avg}</td>
                      <td
                        className={cn(
                          "px-2.5 py-3 text-right text-[13px] font-semibold whitespace-nowrap",
                          c.trend === null || c.trend === 0 ? "text-neutral-400" : c.trend > 0 ? "text-red-600" : "text-green-700",
                        )}
                      >
                        {c.trend === null ? "new" : c.trend === 0 ? "— same" : `${c.trend > 0 ? "↑" : "↓"} ${Math.abs(c.trend)}%`}
                      </td>
                      <td className="px-5 py-3 text-right font-semibold whitespace-nowrap">{money(c.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 p-5">
          <h2 className="font-semibold">Insights</h2>
          {insights.length === 0 ? (
            <p className="text-sm text-neutral-500">Add some transactions in this period to see insights.</p>
          ) : (
            insights.map((i) => (
              <div key={i.label} className="flex gap-3 rounded-xl bg-neutral-50 p-3">
                <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]", i.tone)}>
                  <i.icon size={18} aria-hidden />
                </span>
                <div className="text-[13px]">
                  <div className="text-neutral-600">{i.label}</div>
                  <div className="mt-0.5 text-base font-bold">{i.value}</div>
                  <div className="mt-0.5 text-neutral-500">{i.note}</div>
                </div>
              </div>
            ))
          )}
          <p className="mt-auto text-xs text-neutral-400">Generated {format(now, "d MMM yyyy, HH:mm")}</p>
        </Card>
      </div>
    </div>
  );
}

function Kpi({ label, value, note, className }: { label: string; value: string; note: string; className?: string }) {
  return (
    <Card className="flex flex-col gap-1.5 p-4 md:p-5">
      <span className="text-[13px] text-neutral-600">{label}</span>
      <span className={cn("text-xl font-bold tracking-tight md:text-[26px]", className)}>{value}</span>
      <span className="text-xs text-neutral-500">{note}</span>
    </Card>
  );
}
