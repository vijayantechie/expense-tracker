import type { Metadata } from "next";
import { addMonths, differenceInCalendarDays, format, setDate, startOfDay } from "date-fns";
import { ArrowLeftRight, Banknote, CreditCard, Landmark, Smartphone, Trash2, type LucideIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { getWalletBalances } from "@/lib/wallets";
import { formatDay, formatMoney, percent, toNumber } from "@/lib/format";
import { deleteTransfer, makeDefaultWallet } from "@/actions/wallets";
import { Card, PageHeader, cn } from "@/components/ui";
import { WalletDialog } from "@/components/accounts/wallet-dialog";
import { TransferDialog } from "@/components/accounts/transfer-dialog";

export const metadata: Metadata = { title: "Accounts" };

const TYPE_META: Record<string, { icon: LucideIcon; label: string; color: string }> = {
  BANK: { icon: Landmark, label: "Bank", color: "#650086" },
  CASH: { icon: Banknote, label: "Cash", color: "#0f766e" },
  WALLET: { icon: Smartphone, label: "Wallet", color: "#0369a1" },
  CARD: { icon: CreditCard, label: "Credit card", color: "#c2410c" },
};

function nextDueDate(dueDay: number, now: Date) {
  const clamp = (d: Date) => setDate(d, Math.min(dueDay, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  const thisMonth = clamp(now);
  return startOfDay(thisMonth) >= startOfDay(now) ? thisMonth : clamp(addMonths(now, 1));
}

export default async function AccountsPage() {
  const user = await requireUser();
  const money = (v: number) => formatMoney(v, user.currency, user.locale);
  const signed = (v: number) => (v < 0 ? `−${money(-v)}` : money(v));
  const symbol = { INR: "₹", USD: "$", EUR: "€", GBP: "£" }[user.currency] ?? "";

  const [wallets, { balances, unassigned }, transfers] = await Promise.all([
    prisma.wallet.findMany({ where: { userId: user.id, archived: false }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] }),
    getWalletBalances(user.id),
    prisma.transfer.findMany({
      where: { userId: user.id },
      include: { from: true, to: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 8,
    }),
  ]);

  const list = wallets.map((w) => ({ ...w, balance: balances.get(w.id) ?? 0 }));
  const have = list.filter((w) => w.balance > 0).reduce((a, w) => a + w.balance, 0) + Math.max(0, unassigned);
  const owe = list.filter((w) => w.balance < 0).reduce((a, w) => a - w.balance, 0) + Math.max(0, -unassigned);
  const total = have - owe;
  const positive = list.filter((w) => w.balance > 0);
  const cards = list.filter((w) => w.type === "CARD");
  const now = new Date();

  const transferWallets = list.map((w) => ({ id: w.id, name: w.name, balance: w.balance, balanceText: signed(w.balance) }));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Accounts"
        subtitle="Where your money is kept, and how much is in each place."
        actions={
          <>
            <TransferDialog wallets={transferWallets} currencySymbol={symbol} />
            <WalletDialog trigger="button" />
          </>
        }
      />

      <Card className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-sm text-neutral-600">Total balance · all accounts</div>
            <div className="mt-1 text-[30px] font-bold tracking-tight md:text-[34px]">{signed(total)}</div>
          </div>
          <div className="flex gap-6">
            <div>
              <div className="text-xs text-neutral-500">You have</div>
              <div className="text-lg font-bold text-income">{money(have)}</div>
            </div>
            <div>
              <div className="text-xs text-neutral-500">You owe</div>
              <div className="text-lg font-bold text-expense">{money(owe)}</div>
            </div>
          </div>
        </div>
        {have > 0 && (
          <>
            <div role="img" aria-label="Share of money in each account" className="flex h-3.5 gap-0.5 overflow-hidden rounded-full">
              {positive.map((w) => (
                <div key={w.id} style={{ width: `${(w.balance / have) * 100}%`, backgroundColor: TYPE_META[w.type].color }} />
              ))}
              {unassigned > 0 && <div style={{ width: `${(unassigned / have) * 100}%` }} className="bg-neutral-300" />}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-neutral-600">
              {positive.map((w) => (
                <span key={w.id} className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: TYPE_META[w.type].color }} />
                  {w.name} · {percent(w.balance, have)}%
                </span>
              ))}
              {unassigned !== 0 && (
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-neutral-300" /> Not linked to an account · {signed(unassigned)}
                </span>
              )}
            </div>
          </>
        )}
      </Card>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4">
        {list.map((w) => {
          const meta = TYPE_META[w.type];
          const Icon = meta.icon;
          const main = w.isDefault;
          return (
            <div
              key={w.id}
              className={cn(
                "flex min-h-[200px] flex-col gap-3.5 rounded-[14px] p-[18px]",
                main ? "bg-primary text-white" : "border border-neutral-200 bg-white",
              )}
            >
              <div className="flex items-start justify-between">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-[10px]"
                  style={main ? { background: "rgba(255,255,255,0.16)" } : { color: meta.color, backgroundColor: `color-mix(in srgb, ${meta.color} 14%, white)` }}
                >
                  <Icon size={20} aria-hidden />
                </span>
                <div className="flex items-center gap-1">
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", main ? "bg-white/20" : "bg-neutral-100 text-neutral-600")}>
                    {main ? "Main" : meta.label}
                  </span>
                  <WalletDialog
                    trigger="edit"
                    initial={{
                      id: w.id,
                      name: w.name,
                      type: w.type,
                      last4: w.last4,
                      creditLimit: w.creditLimit ? toNumber(w.creditLimit) : null,
                      dueDay: w.dueDay,
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="text-[15px] font-semibold">{w.name}</div>
                <div className={cn("text-xs", main ? "text-white/75" : "text-neutral-500")}>
                  {meta.label}
                  {w.last4 ? ` · •••• ${w.last4}` : ""}
                </div>
              </div>
              <div className={cn("mt-auto text-[28px] font-bold tracking-tight", !main && w.balance < 0 && "text-expense")}>{signed(w.balance)}</div>
              {!main && (
                <form action={makeDefaultWallet} className="border-t border-neutral-100 pt-2.5">
                  <input type="hidden" name="id" value={w.id} />
                  <button type="submit" className="text-xs font-medium text-primary hover:underline">
                    Make main account
                  </button>
                </form>
              )}
              {main && <div className="border-t border-white/20 pt-2.5 text-xs text-white/80">New transactions use this account first</div>}
            </div>
          );
        })}
        <WalletDialog trigger="card" />
      </div>

      <div className="flex flex-wrap gap-4">
        <Card className="flex min-w-0 flex-[2_1_440px] flex-col p-5">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h2 className="font-semibold">Recent transfers</h2>
              <p className="text-[13px] text-neutral-500">Moving money between your accounts</p>
            </div>
          </div>
          {transfers.length === 0 ? (
            <p className="py-6 text-sm text-neutral-500">No transfers yet. Use &quot;Transfer money&quot; for things like ATM withdrawals or paying a card bill.</p>
          ) : (
            transfers.map((t) => (
              <div key={t.id} className="flex items-center gap-3 border-t border-neutral-100 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-neutral-100 text-neutral-600">
                  <ArrowLeftRight size={16} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 font-medium">
                    {t.from.name} <span className="text-neutral-400">→</span> {t.to.name}
                  </div>
                  <div className="text-xs text-neutral-500">
                    {t.note ? `${t.note} · ` : ""}
                    {formatDay(t.date)}
                  </div>
                </div>
                <span className="font-semibold whitespace-nowrap">{money(toNumber(t.amount))}</span>
                <form action={deleteTransfer}>
                  <input type="hidden" name="id" value={t.id} />
                  <button type="submit" aria-label="Delete transfer" className="flex h-8 w-8 items-center justify-center rounded-md text-red-600 hover:bg-red-50">
                    <Trash2 size={15} aria-hidden />
                  </button>
                </form>
              </div>
            ))
          )}
          <p className="mt-2 text-xs text-neutral-500">Transfers move money between your own accounts, so they don&apos;t count as income or expense.</p>
        </Card>

        {cards.length > 0 && (
          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
            {cards.map((c) => {
              const used = Math.max(0, -c.balance);
              const limit = c.creditLimit ? toNumber(c.creditLimit) : 0;
              const p = percent(used, limit);
              const due = c.dueDay ? nextDueDate(c.dueDay, now) : null;
              const daysToDue = due ? differenceInCalendarDays(due, now) : null;
              return (
                <Card key={c.id} className="flex flex-col gap-3.5 p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-semibold">{c.name}</h2>
                    {c.last4 && <span className="text-xs text-neutral-500">•••• {c.last4}</span>}
                  </div>
                  {limit > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex justify-between text-[13px]">
                        <span>
                          <strong>{money(used)}</strong> <span className="text-neutral-500">used</span>
                        </span>
                        <span className="text-neutral-600">of {money(limit)} limit</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-neutral-100">
                        <div className="h-full min-w-1.5 rounded-full bg-chart-expense" style={{ width: `${Math.min(100, p)}%` }} />
                      </div>
                      <span className="text-xs text-neutral-500">
                        {money(Math.max(0, limit - used))} still available · {p}% used
                      </span>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-neutral-50 p-3">
                      <div className="text-xs text-neutral-500">Bill amount</div>
                      <div className="mt-0.5 font-bold">{money(used)}</div>
                    </div>
                    <div className={cn("rounded-xl p-3", due ? "bg-orange-50 text-orange-900" : "bg-neutral-50")}>
                      <div className="text-xs opacity-80">Due date</div>
                      <div className="mt-0.5 font-bold">
                        {due ? `${format(due, "d MMM")} · ${daysToDue === 0 ? "today" : `${daysToDue} days`}` : "Not set"}
                      </div>
                    </div>
                  </div>
                  {used > 0 && <TransferDialog wallets={transferWallets} defaultTo={c.id} label="Pay card bill" variant="primary" currencySymbol={symbol} />}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
