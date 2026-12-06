import type { Metadata } from "next";
import Link from "next/link";
import { endOfMonth, format, startOfMonth } from "date-fns";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatMoney, percent, toNumber } from "@/lib/format";
import { Card, PageHeader, cn } from "@/components/ui";
import { CategoryIcon } from "@/components/category-icon";
import { CategoryDialog } from "@/components/categories/category-dialog";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const money = (v: number) => formatMoney(v, user.currency, user.locale);
  const type = sp.type === "income" ? "INCOME" : "EXPENSE";

  const now = new Date();
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);

  const [categories, counts, stats] = await Promise.all([
    prisma.category.findMany({
      where: { userId: user.id, isSystem: false, type },
      include: { budget: true },
      orderBy: { name: "asc" },
    }),
    prisma.category.groupBy({ by: ["type"], where: { userId: user.id, isSystem: false }, _count: true }),
    prisma.transaction.groupBy({
      by: ["categoryId"],
      where: { userId: user.id, type, date: { gte: monthStart, lte: monthEnd } },
      _sum: { amount: true },
      _count: true,
    }),
  ]);

  const countOf = (t: string) => counts.find((c) => c.type === t)?._count ?? 0;
  const statFor = (id: string) => stats.find((s) => s.categoryId === id);
  const monthName = format(now, "MMMM");

  // Most-used first, then alphabetical
  const sorted = [...categories].sort(
    (a, b) => toNumber(statFor(b.id)?._sum.amount) - toNumber(statFor(a.id)?._sum.amount) || a.name.localeCompare(b.name),
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Categories"
        subtitle="Group your spending and income, and set a monthly budget for each."
        actions={<CategoryDialog trigger="button" defaultType={type} />}
      />

      <div role="group" aria-label="Category type" className="flex w-fit gap-0.5 rounded-[10px] bg-neutral-100 p-1">
        {[
          ["expense", "EXPENSE", "Expense"],
          ["income", "INCOME", "Income"],
        ].map(([slug, t, label]) => (
          <Link
            key={slug}
            href={`/categories?type=${slug}`}
            aria-current={type === t ? "true" : undefined}
            className={cn(
              "flex h-9 items-center rounded-[7px] px-4 text-sm font-medium",
              type === t ? "bg-primary text-white" : "text-neutral-600 hover:text-neutral-900",
            )}
          >
            {label} · {countOf(t)}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
        {sorted.map((c) => {
          const s = statFor(c.id);
          const amount = toNumber(s?._sum.amount);
          const n = s?._count ?? 0;
          const limit = c.budget ? toNumber(c.budget.amount) : 0;
          const p = percent(amount, limit);
          const warn = p >= 90;
          return (
            <Card key={c.id} className="flex flex-col gap-3.5 p-4">
              <div className="flex items-center gap-3">
                <CategoryIcon icon={c.icon} color={c.color} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-semibold">{c.name}</div>
                  <div className="text-xs text-neutral-500">
                    {n} transaction{n === 1 ? "" : "s"} this month
                  </div>
                </div>
                <CategoryDialog
                  trigger="edit"
                  initial={{ id: c.id, name: c.name, type: c.type, icon: c.icon, color: c.color, budget: limit || null }}
                />
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-xl font-bold">{money(amount)}</span>
                <span className="text-xs text-neutral-500">
                  {type === "EXPENSE" ? "spent" : "received"} in {monthName}
                </span>
              </div>
              {type === "EXPENSE" &&
                (limit > 0 ? (
                  <div className="flex flex-col gap-1.5">
                    <div className="h-1.5 overflow-hidden rounded-full bg-neutral-100">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.min(100, p)}%`, backgroundColor: warn ? "#dc2626" : c.color }}
                      />
                    </div>
                    <span className={cn("text-xs", warn ? "text-red-700" : "text-neutral-500")}>
                      {warn
                        ? `${p}% of ${money(limit)} budget — limit reached soon`
                        : `${p}% of ${money(limit)} budget · ${money(Math.max(0, limit - amount))} left`}
                    </span>
                  </div>
                ) : (
                  <Link href="/budgets" className="w-fit text-[13px] font-medium text-primary hover:underline">
                    + Set monthly budget
                  </Link>
                ))}
            </Card>
          );
        })}
        <CategoryDialog trigger="card" defaultType={type} />
      </div>
    </div>
  );
}
