import type { Metadata } from "next";
import Link from "next/link";
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { FREQUENCY_LABEL, monthlyAmount, occurrences } from "@/lib/recurring";
import { processDueRecurring } from "@/lib/recurring-runner";
import { formatMoney, formatSigned, toDateInput, toNumber } from "@/lib/format";
import { deleteRecurring, toggleRecurring } from "@/actions/recurring";
import { Card, PageHeader, cn } from "@/components/ui";
import { CategoryIcon } from "@/components/category-icon";
import { ConfirmForm } from "@/components/confirm-form";
import { RecurringDialog } from "@/components/recurring/recurring-dialog";

export const metadata: Metadata = { title: "Recurring" };

function parseMonth(v: string | undefined, now: Date) {
  if (v && /^\d{4}-\d{2}$/.test(v)) {
    const [y, m] = v.split("-").map(Number);
    if (m >= 1 && m <= 12) return new Date(y, m - 1, 15);
  }
  return now;
}

export default async function RecurringPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser();
  await processDueRecurring(user.id); // catch up anything due before showing the page
  const money = (v: number) => formatMoney(v, user.currency, user.locale);
  const weekStartsOn = user.weekStartsOn === 0 ? 0 : 1;

  const now = new Date();
  const month = parseMonth(sp.month, now);
  const monthStart = startOfMonth(month);
  const monthEnd = endOfMonth(month);
  const todayStart = new Date(`${toDateInput(now)}T00:00:00.000Z`);

  const [rules, categories, wallets] = await Promise.all([
    prisma.recurring.findMany({
      where: { userId: user.id },
      include: { category: true, wallet: true },
      orderBy: [{ active: "desc" }, { nextDate: "asc" }],
    }),
    prisma.category.findMany({ where: { userId: user.id, isSystem: false }, orderBy: { name: "asc" }, select: { id: true, name: true, type: true } }),
    prisma.wallet.findMany({ where: { userId: user.id, archived: false }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }], select: { id: true, name: true, isDefault: true } }),
  ]);
  const active = rules.filter((r) => r.active);

  // Summary
  const perMonth = (type: "INCOME" | "EXPENSE") =>
    active.filter((r) => r.type === type).reduce((a, r) => a + monthlyAmount(toNumber(r.amount), r.frequency), 0);
  const recurringIncome = perMonth("INCOME");
  const fixedCosts = perMonth("EXPENSE");
  const restOfMonth = active
    .filter((r) => r.type === "EXPENSE")
    .flatMap((r) => occurrences(r, todayStart, endOfMonth(now)).map(() => toNumber(r.amount)))
    .reduce((a, v) => a + v, 0);

  // Next 30 days
  const upcoming = active
    .flatMap((r) => occurrences(r, todayStart, addDays(now, 30)).map((date) => ({ r, date })))
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  // Calendar for the chosen month
  const dueByDay = new Map<string, { type: string }[]>();
  for (const r of rules) {
    if (!r.active) continue;
    for (const d of occurrences(r, monthStart, monthEnd)) {
      const k = format(d, "yyyy-MM-dd");
      dueByDay.set(k, [...(dueByDay.get(k) ?? []), { type: r.type }]);
    }
  }
  const days = eachDayOfInterval({
    start: startOfWeek(monthStart, { weekStartsOn }),
    end: endOfWeek(monthEnd, { weekStartsOn }),
  });
  const dows = days.slice(0, 7).map((d) => format(d, "EEE"));
  const monthLink = (d: Date) => `/recurring?month=${format(d, "yyyy-MM")}`;

  const toValue = (r: (typeof rules)[number]) => ({
    id: r.id,
    name: r.name,
    type: r.type,
    amount: toNumber(r.amount),
    categoryId: r.categoryId,
    walletId: r.walletId,
    frequency: r.frequency,
    nextDate: toDateInput(r.nextDate),
    endDate: r.endDate ? toDateInput(r.endDate) : null,
    mode: r.mode,
  });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Recurring"
        subtitle="Salary, rent, bills and subscriptions that repeat — added for you on time."
        actions={<RecurringDialog trigger="button" categories={categories} wallets={wallets} />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Stat label="Recurring income / month" value={`+${money(recurringIncome)}`} valueClass="text-income" />
        <Stat label="Fixed costs / month" value={`−${money(fixedCosts)}`} valueClass="text-expense" />
        <Stat label="Left after fixed costs" value={money(recurringIncome - fixedCosts)} />
        <Stat
          label={`Still due in ${format(now, "MMMM")}`}
          value={money(restOfMonth)}
          valueClass="text-primary"
          note={upcoming[0] ? `Next: ${upcoming[0].r.name}, ${format(upcoming[0].date, "d MMM")}` : "Nothing coming up"}
        />
      </div>

      <div className="flex flex-wrap gap-4">
        <Card className="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{format(month, "MMMM yyyy")}</h2>
            <div className="flex gap-1">
              <Link href={monthLink(subMonths(month, 1))} aria-label="Previous month" className="flex h-8 w-8 items-center justify-center rounded-md border border-neutral-200">
                ‹
              </Link>
              <Link href={monthLink(addMonths(month, 1))} aria-label="Next month" className="flex h-8 w-8 items-center justify-center rounded-md border border-neutral-200">
                ›
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {dows.map((d) => (
              <span key={d} className="py-1 text-[11px] font-medium text-neutral-500">
                {d}
              </span>
            ))}
            {days.map((d) => {
              const key = format(d, "yyyy-MM-dd");
              const due = dueByDay.get(key) ?? [];
              const inMonth = isSameMonth(d, month);
              const today = isSameDay(d, now);
              return (
                <div
                  key={key}
                  className={cn(
                    "flex h-10 flex-col items-center justify-center gap-[3px] rounded-lg text-[13px]",
                    today ? "bg-primary font-bold text-white" : inMonth ? "text-neutral-900" : "text-neutral-300",
                  )}
                >
                  <span>{format(d, "d")}</span>
                  <span className="flex h-[5px] gap-0.5">
                    {due.slice(0, 3).map((x, i) => (
                      <span key={i} className={cn("h-[5px] w-[5px] rounded-full", x.type === "INCOME" ? "bg-green-600" : "bg-red-500")} />
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex gap-3.5 text-xs text-neutral-600">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-green-600" /> Income
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-red-500" /> Payment
            </span>
          </div>
        </Card>

        <Card className="flex min-w-0 flex-[2_1_440px] flex-col p-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold">Coming up · next 30 days</h2>
            <span className="text-[13px] text-neutral-500">{upcoming.length} due</span>
          </div>
          {upcoming.length === 0 ? (
            <p className="py-6 text-sm text-neutral-500">Nothing due in the next 30 days.</p>
          ) : (
            upcoming.slice(0, 8).map(({ r, date }) => {
              const diff = Math.round((date.getTime() - todayStart.getTime()) / 86_400_000);
              return (
                <div key={`${r.id}-${date.toISOString()}`} className="flex items-center gap-3 border-t border-neutral-100 py-2.5">
                  <div className="w-12 shrink-0 text-center">
                    <div className="text-[11px] text-neutral-500 uppercase">{format(date, "MMM")}</div>
                    <div className="text-lg leading-tight font-bold">{format(date, "d")}</div>
                  </div>
                  <CategoryIcon icon={r.category.icon} color={r.category.color} size={34} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{r.name}</div>
                    <div className="text-xs text-neutral-500">
                      {diff <= 0 ? "today" : diff === 1 ? "tomorrow" : `in ${diff} days`}
                      {r.wallet ? ` · ${r.wallet.name}` : ""}
                    </div>
                  </div>
                  <ModePill mode={r.mode} />
                  <span className={cn("min-w-20 text-right font-semibold whitespace-nowrap", r.type === "INCOME" ? "text-income" : "text-expense")}>
                    {formatSigned(r.amount, r.type, user.currency, user.locale)}
                  </span>
                </div>
              );
            })
          )}
        </Card>
      </div>

      <Card className="flex flex-col">
        <div className="px-5 py-4">
          <h2 className="font-semibold">All recurring</h2>
          <p className="text-[13px] text-neutral-500">Switch one off to pause it without deleting it</p>
        </div>
        {rules.length === 0 ? (
          <p className="px-5 pb-8 text-sm text-neutral-500">Nothing yet. Add your salary, rent or a subscription to get started.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-sm">
              <thead>
                <tr className="bg-neutral-50 text-left text-xs text-neutral-500">
                  <th className="px-5 py-2.5 font-medium">Name</th>
                  <th className="px-2.5 py-2.5 font-medium">Repeats</th>
                  <th className="px-2.5 py-2.5 font-medium">Next date</th>
                  <th className="px-2.5 py-2.5 font-medium">Account</th>
                  <th className="px-2.5 py-2.5 font-medium">When due</th>
                  <th className="px-2.5 py-2.5 text-right font-medium">Amount</th>
                  <th className="px-5 py-2.5 text-right font-medium">Active</th>
                </tr>
              </thead>
              <tbody>
                {rules.map((r) => (
                  <tr key={r.id} className={cn("border-t border-neutral-100", !r.active && "text-neutral-400")}>
                    <td className="px-5 py-3">
                      <div className={cn("flex items-center gap-2.5", !r.active && "opacity-60")}>
                        <CategoryIcon icon={r.category.icon} color={r.category.color} size={34} />
                        <div>
                          <div className="font-medium">{r.name}</div>
                          <div className="text-xs text-neutral-500">{r.category.name}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-2.5 py-3">{FREQUENCY_LABEL[r.frequency]}</td>
                    <td className="px-2.5 py-3">{r.active ? format(r.nextDate, "d MMM yyyy") : "Paused"}</td>
                    <td className="px-2.5 py-3">{r.wallet?.name ?? "—"}</td>
                    <td className="px-2.5 py-3">
                      <ModePill mode={r.mode} />
                    </td>
                    <td className={cn("px-2.5 py-3 text-right font-semibold whitespace-nowrap", r.active && (r.type === "INCOME" ? "text-income" : "text-expense"))}>
                      {formatSigned(r.amount, r.type, user.currency, user.locale)}
                    </td>
                    <td className="px-5 py-2">
                      <div className="flex items-center justify-end gap-1">
                        <form action={toggleRecurring}>
                          <input type="hidden" name="id" value={r.id} />
                          <button
                            type="submit"
                            role="switch"
                            aria-checked={r.active}
                            aria-label={`${r.name} active`}
                            className={cn("flex h-6 w-10 rounded-full p-[3px]", r.active ? "justify-end bg-primary" : "justify-start bg-neutral-300")}
                          >
                            <span className="h-[18px] w-[18px] rounded-full bg-white shadow" />
                          </button>
                        </form>
                        <RecurringDialog trigger="edit" initial={toValue(r)} categories={categories} wallets={wallets} />
                        <ConfirmForm action={deleteRecurring} fields={{ id: r.id }} message={`Delete "${r.name}"? Transactions it already added stay.`}>
                          <button type="submit" aria-label={`Delete ${r.name}`} className="flex h-8 w-8 items-center justify-center rounded-md text-red-600 hover:bg-red-50">
                            <Trash2 size={15} aria-hidden />
                          </button>
                        </ConfirmForm>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function Stat({ label, value, note, valueClass }: { label: string; value: string; note?: string; valueClass?: string }) {
  return (
    <Card className="flex flex-col gap-1.5 p-4 md:p-5">
      <span className="text-[13px] text-neutral-600">{label}</span>
      <span className={cn("text-xl font-bold tracking-tight md:text-[26px]", valueClass)}>{value}</span>
      {note && <span className="text-xs text-neutral-500">{note}</span>}
    </Card>
  );
}

function ModePill({ mode }: { mode: "AUTO" | "REMIND" }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        mode === "AUTO" ? "bg-primary/10 text-primary" : "bg-amber-100 text-amber-700",
      )}
    >
      {mode === "AUTO" ? "Auto-add" : "Remind me"}
    </span>
  );
}
