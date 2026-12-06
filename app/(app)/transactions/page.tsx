import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { getDateRange, parsePeriod } from "@/lib/date-range";
import { formatDay, formatMoney, formatSigned, toDateInput, toNumber } from "@/lib/format";
import { Card, PageHeader, cn } from "@/components/ui";
import { PeriodFilter } from "@/components/period-filter";
import { CategoryIcon } from "@/components/category-icon";
import { TransactionSheet } from "@/components/transactions/transaction-sheet";
import { DeleteTransactionButton } from "@/components/transactions/delete-button";

export const metadata: Metadata = { title: "Transactions" };

const PAGE_SIZE = 20;

type SP = {
  period?: string;
  from?: string;
  to?: string;
  type?: string;
  category?: string;
  q?: string;
  page?: string;
  new?: string;
};

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const money = (v: number) => formatMoney(v, user.currency, user.locale);

  const period = parsePeriod(sp.period);
  const range = getDateRange(period, sp.from, sp.to, user.weekStartsOn === 0 ? 0 : 1);
  const type = sp.type === "income" ? "INCOME" : sp.type === "expense" ? "EXPENSE" : undefined;
  const page = Math.max(1, Number(sp.page) || 1);

  const where: Prisma.TransactionWhereInput = {
    userId: user.id,
    date: { gte: range.start, lte: range.end },
    ...(type && { type }),
    ...(sp.category && { categoryId: sp.category }),
    ...(sp.q && { note: { contains: sp.q, mode: "insensitive" } }),
  };

  const [rows, count, totals, categories, wallets] = await Promise.all([
    prisma.transaction.findMany({
      where,
      include: { category: true, wallet: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.transaction.count({ where }),
    prisma.transaction.groupBy({
      by: ["type"],
      where: { userId: user.id, date: { gte: range.start, lte: range.end }, category: { isSystem: false } },
      _sum: { amount: true },
    }),
    prisma.category.findMany({
      where: { userId: user.id, isSystem: false },
      orderBy: { name: "asc" },
      select: { id: true, name: true, type: true },
    }),
    prisma.wallet.findMany({
      where: { userId: user.id, archived: false },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      select: { id: true, name: true, isDefault: true },
    }),
  ]);

  const income = toNumber(totals.find((t) => t.type === "INCOME")?._sum.amount);
  const expense = toNumber(totals.find((t) => t.type === "EXPENSE")?._sum.amount);
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  // Keeps the other filters when one changes
  const keep = { period, from: sp.from, to: sp.to, type: sp.type, category: sp.category, q: sp.q };
  const link = (changes: Partial<SP>) => {
    const params = new URLSearchParams();
    Object.entries({ ...keep, ...changes }).forEach(([k, v]) => v && params.set(k, v));
    return `/transactions?${params}`;
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Transactions"
        subtitle="Every rupee in and out, in one place."
        actions={<TransactionSheet categories={categories} wallets={wallets} defaultOpen={sp.new === "1"} />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Summary label={`Income · ${range.label}`} value={`+${money(income)}`} className="text-income" />
        <Summary label={`Expenses · ${range.label}`} value={`−${money(expense)}`} className="text-expense" />
        <Summary label="Net savings" value={money(income - expense)} className="col-span-2 lg:col-span-1" />
      </div>

      <Card className="flex flex-col">
        <div className="border-b border-neutral-200 p-4">
          <PeriodFilter
            basePath="/transactions"
            period={period}
            label={range.label}
            from={sp.from ?? toDateInput(range.start)}
            to={sp.to ?? toDateInput(range.end)}
            keep={{ type: sp.type, category: sp.category, q: sp.q }}
          />
        </div>

        <form method="get" action="/transactions" className="flex flex-wrap items-center gap-2.5 border-b border-neutral-200 p-4">
          {Object.entries({ period, from: sp.from, to: sp.to, type: sp.type }).map(
            ([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />,
          )}
          <label className="flex h-10 min-w-[200px] flex-1 items-center gap-2 rounded-lg border border-neutral-200 px-2.5 text-neutral-500">
            <Search size={16} aria-hidden />
            <input
              name="q"
              defaultValue={sp.q}
              placeholder="Search notes…"
              aria-label="Search notes"
              className="min-w-0 flex-1 bg-transparent text-sm text-neutral-900 outline-none"
            />
          </label>
          <select
            name="category"
            defaultValue={sp.category ?? ""}
            aria-label="Category"
            className="h-10 rounded-lg border border-neutral-200 bg-white px-2.5 text-sm"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button type="submit" className="h-10 rounded-lg border border-neutral-200 px-3.5 text-sm font-medium hover:bg-neutral-50">
            Filter
          </button>
          <div role="group" aria-label="Filter by type" className="flex rounded-lg bg-neutral-100 p-[3px]">
            {[
              ["", "All"],
              ["income", "Income"],
              ["expense", "Expense"],
            ].map(([value, label]) => (
              <Link
                key={label}
                href={link({ type: value || undefined, page: undefined })}
                className={cn(
                  "flex h-8 items-center rounded-md px-3 text-[13px]",
                  (sp.type ?? "") === value ? "bg-white font-medium shadow-sm" : "text-neutral-600",
                )}
              >
                {label}
              </Link>
            ))}
          </div>
        </form>

        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-16 text-center">
            <p className="font-medium">No transactions here yet</p>
            <p className="text-sm text-neutral-500">Try another period, or add your first one.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead>
                <tr className="bg-neutral-50 text-left text-xs text-neutral-500">
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-2.5 py-2.5 font-medium">Description</th>
                  <th className="px-2.5 py-2.5 font-medium">Category</th>
                  <th className="px-2.5 py-2.5 font-medium">Account</th>
                  <th className="px-2.5 py-2.5 text-right font-medium">Amount</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id} className="border-t border-neutral-100">
                    <td className="whitespace-nowrap px-4 py-3 text-neutral-600">{formatDay(t.date)}</td>
                    <td className="px-2.5 py-3">
                      <div className="font-medium">{t.note || t.category.name}</div>
                      {t.paymentMethod && <div className="text-xs text-neutral-500">{t.paymentMethod}</div>}
                    </td>
                    <td className="px-2.5 py-3">
                      <span className="inline-flex items-center gap-2">
                        <CategoryIcon icon={t.category.icon} color={t.category.color} size={26} />
                        {t.category.name}
                      </span>
                    </td>
                    <td className="px-2.5 py-3 text-neutral-600">{t.wallet?.name ?? "—"}</td>
                    <td
                      className={cn(
                        "whitespace-nowrap px-2.5 py-3 text-right font-semibold",
                        t.type === "INCOME" ? "text-income" : "text-expense",
                      )}
                    >
                      {formatSigned(t.amount, t.type, user.currency, user.locale)}
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex justify-end gap-1">
                        <TransactionSheet
                          categories={categories}
                          wallets={wallets}
                          trigger="icon"
                          initial={{
                            id: t.id,
                            type: t.type,
                            amount: toNumber(t.amount),
                            categoryId: t.categoryId,
                            walletId: t.walletId,
                            date: toDateInput(t.date),
                            paymentMethod: t.paymentMethod,
                            note: t.note,
                          }}
                        />
                        <DeleteTransactionButton id={t.id} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 px-4 py-3 text-[13px] text-neutral-500">
          <span>
            {count === 0
              ? "0 transactions"
              : `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, count)} of ${count}`}
          </span>
          <div className="flex items-center gap-2">
            <span>
              Page {page} of {pages}
            </span>
            <PageLink href={link({ page: String(page - 1) })} disabled={page <= 1} label="Previous page">
              ‹
            </PageLink>
            <PageLink href={link({ page: String(page + 1) })} disabled={page >= pages} label="Next page">
              ›
            </PageLink>
          </div>
        </div>
      </Card>
    </div>
  );
}

function Summary({ label, value, className }: { label: string; value: string; className?: string }) {
  const [wrap, text] = className?.startsWith("col-span") ? [className, ""] : ["", className];
  return (
    <Card className={cn("flex flex-col gap-1 p-4", wrap)}>
      <span className="text-[13px] text-neutral-600">{label}</span>
      <span className={cn("text-xl font-bold md:text-[22px]", text)}>{value}</span>
    </Card>
  );
}

function PageLink({ href, disabled, label, children }: { href: string; disabled: boolean; label: string; children: React.ReactNode }) {
  const cls = "flex h-8 w-8 items-center justify-center rounded-md border border-neutral-200 bg-white";
  return disabled ? (
    <span aria-disabled className={cn(cls, "opacity-40")} aria-label={label}>
      {children}
    </span>
  ) : (
    <Link href={href} className={cls} aria-label={label}>
      {children}
    </Link>
  );
}
