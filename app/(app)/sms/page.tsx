import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { format } from "date-fns";
import { CircleCheck, CircleAlert, MessageSquareText } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatMoney, formatSigned, toNumber } from "@/lib/format";
import { guessCategoryId } from "@/lib/sms-ingest";
import { addAllMissing, addSms, deleteSms, ignoreSms, mergeSms, restoreSms } from "@/actions/sms";
import { Card, PageHeader, buttonClass, cn } from "@/components/ui";
import { PasteBox } from "@/components/sms/paste-box";
import { SetupCard } from "@/components/sms/setup-card";

export const metadata: Metadata = { title: "SMS import" };

const TABS = [
  { id: "review", label: "To review" },
  { id: "done", label: "Done" },
  { id: "ignored", label: "Ignored" },
] as const;

export default async function SmsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sp = await searchParams;
  const tab = TABS.some((t) => t.id === sp.tab) ? (sp.tab as (typeof TABS)[number]["id"]) : "review";
  const user = await requireUser();
  const money = (v: number) => formatMoney(v, user.currency, user.locale);

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const endpoint = `${proto}://${host}/api/sms`;

  const status = tab === "review" ? ["PENDING" as const] : tab === "done" ? ["ADDED" as const, "MATCHED" as const] : ["IGNORED" as const];
  const [items, counts, me, categories, wallets] = await Promise.all([
    prisma.smsImport.findMany({
      where: { userId: user.id, status: { in: status } },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 60,
      include: { transaction: { include: { category: true } } },
    }),
    prisma.smsImport.groupBy({ by: ["status"], where: { userId: user.id }, _count: true }),
    prisma.user.findUnique({ where: { id: user.id }, select: { smsKeyHash: true } }),
    prisma.category.findMany({ where: { userId: user.id, isSystem: false }, orderBy: { name: "asc" }, select: { id: true, name: true, type: true } }),
    prisma.wallet.findMany({ where: { userId: user.id, archived: false }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] }),
  ]);
  const count = (...s: string[]) => counts.filter((c) => s.includes(c.status)).reduce((a, c) => a + c._count, 0);
  const tabCount = { review: count("PENDING"), done: count("ADDED", "MATCHED"), ignored: count("IGNORED") };

  // Suggested matches and guessed categories for the review list
  const matchIds = items.map((i) => i.matchId).filter((x): x is string => Boolean(x));
  const matches = matchIds.length
    ? await prisma.transaction.findMany({ where: { id: { in: matchIds }, userId: user.id }, include: { category: true, wallet: true } })
    : [];
  const guesses = new Map<string, string | null>();
  if (tab === "review") {
    for (const i of items) if (!i.matchId) guesses.set(i.id, await guessCategoryId(user.id, i.type, i.merchant, i.raw));
  }
  const walletFor = (last4: string | null) => (last4 && wallets.find((w) => w.last4 === last4)) || wallets[0];
  const missingCount = tab === "review" ? items.filter((i) => !i.matchId).length : 0;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="SMS import"
        subtitle="Bank messages from your phone. Add the missing ones and merge the ones you already entered."
      />

      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[2_1_520px] flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label="SMS list" className="flex gap-0.5 rounded-[10px] bg-neutral-100 p-1">
              {TABS.map((t) => (
                <Link
                  key={t.id}
                  href={`/sms?tab=${t.id}`}
                  aria-current={tab === t.id ? "true" : undefined}
                  className={cn(
                    "flex h-9 items-center gap-1.5 rounded-[7px] px-3.5 text-[13px] font-medium",
                    tab === t.id ? "bg-primary text-white" : "text-neutral-600 hover:text-neutral-900",
                  )}
                >
                  {t.label}
                  <span className={cn("rounded-full px-1.5 text-[11px]", tab === t.id ? "bg-white/20" : "bg-neutral-200")}>{tabCount[t.id]}</span>
                </Link>
              ))}
            </div>
            {tab === "review" && missingCount > 0 && (
              <form action={addAllMissing}>
                <button type="submit" className={buttonClass("primary", "h-9 px-3.5")}>
                  Add all {missingCount} missing
                </button>
              </form>
            )}
          </div>

          {items.length === 0 ? (
            <Card className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <MessageSquareText size={28} className="text-neutral-400" aria-hidden />
              <p className="font-medium">{tab === "review" ? "Nothing to review" : tab === "done" ? "Nothing here yet" : "No ignored messages"}</p>
              <p className="max-w-sm text-sm text-neutral-500">
                {tab === "review" ? "Paste bank SMS on the right, or set up auto-import so new ones arrive here by themselves." : ""}
              </p>
            </Card>
          ) : (
            items.map((s) => {
              const amount = toNumber(s.amount);
              const match = s.matchId ? matches.find((m) => m.id === s.matchId) : undefined;
              const header = (
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className={cn("text-base font-bold", s.type === "INCOME" ? "text-income" : "text-expense")}>
                        {formatSigned(amount, s.type, user.currency, user.locale)}
                      </span>
                      <span className="truncate font-medium">{s.merchant ?? (s.type === "INCOME" ? "Money received" : "Money spent")}</span>
                    </div>
                    <div className="text-xs text-neutral-500">
                      {format(s.date, "d MMM yyyy")}
                      {s.last4 ? ` · A/c ••${s.last4}` : ""}
                      {s.refNo ? ` · Ref ${s.refNo}` : ""}
                    </div>
                  </div>
                </div>
              );
              const raw = (
                <details className="text-xs text-neutral-500">
                  <summary className="cursor-pointer select-none">Original SMS</summary>
                  <p className="mt-1 rounded-lg bg-neutral-50 p-2 leading-relaxed whitespace-pre-wrap">{s.raw}</p>
                </details>
              );

              if (tab === "done") {
                return (
                  <Card key={s.id} className="flex flex-col gap-2 p-3.5">
                    {header}
                    <div className="flex items-center gap-1.5 text-[13px] text-green-700">
                      <CircleCheck size={15} aria-hidden />
                      {s.status === "MATCHED" ? "Merged with an existing entry" : "Added"}
                      {s.transaction ? ` · ${s.transaction.category.name}` : ""}
                    </div>
                    {raw}
                  </Card>
                );
              }

              if (tab === "ignored") {
                return (
                  <Card key={s.id} className="flex flex-col gap-2 p-3.5">
                    {header}
                    <div className="flex gap-2">
                      <form action={restoreSms}>
                        <input type="hidden" name="id" value={s.id} />
                        <button type="submit" className={buttonClass("outline", "h-8 px-3 text-[13px]")}>
                          Back to review
                        </button>
                      </form>
                      <form action={deleteSms}>
                        <input type="hidden" name="id" value={s.id} />
                        <button type="submit" className={buttonClass("ghost", "h-8 px-3 text-[13px] text-red-600")}>
                          Delete
                        </button>
                      </form>
                    </div>
                    {raw}
                  </Card>
                );
              }

              const ignoreForm = (
                <form action={ignoreSms}>
                  <input type="hidden" name="id" value={s.id} />
                  <button type="submit" className={buttonClass("ghost", "h-9 px-3 text-[13px] text-neutral-600")}>
                    Ignore
                  </button>
                </form>
              );

              if (match) {
                return (
                  <Card key={s.id} className="flex flex-col gap-2.5 border-green-200 p-3.5">
                    {header}
                    <div className="flex items-start gap-2 rounded-lg bg-green-50 px-3 py-2 text-[13px] text-green-900">
                      <CircleCheck size={16} className="mt-0.5 shrink-0" aria-hidden />
                      <span>
                        <strong>Already recorded:</strong> {match.note || match.category.name} · {money(toNumber(match.amount))} ·{" "}
                        {format(match.date, "d MMM")}
                        {match.wallet ? ` · ${match.wallet.name}` : ""} ({match.category.name})
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <form action={mergeSms}>
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="transactionId" value={match.id} />
                        <button type="submit" className={buttonClass("primary", "h-9 px-4 text-[13px]")}>
                          Merge
                        </button>
                      </form>
                      <form action={addSms}>
                        <input type="hidden" name="id" value={s.id} />
                        <button type="submit" className={buttonClass("outline", "h-9 px-3 text-[13px]")}>
                          It&apos;s different — add new
                        </button>
                      </form>
                      {ignoreForm}
                    </div>
                    {raw}
                  </Card>
                );
              }

              const options = categories.filter((c) => c.type === s.type);
              return (
                <Card key={s.id} className="flex flex-col gap-2.5 border-amber-200 p-3.5">
                  {header}
                  <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
                    <CircleAlert size={16} className="shrink-0" aria-hidden />
                    <span>
                      <strong>Missing:</strong> not in your tracker yet.
                    </span>
                  </div>
                  <form action={addSms} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={s.id} />
                    <select
                      name="categoryId"
                      defaultValue={guesses.get(s.id) ?? ""}
                      aria-label="Category"
                      className="h-9 min-w-[140px] flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 text-[13px] sm:flex-none"
                    >
                      {options.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <select
                      name="walletId"
                      defaultValue={walletFor(s.last4)?.id ?? ""}
                      aria-label="Account"
                      className="h-9 min-w-[130px] flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 text-[13px] sm:flex-none"
                    >
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                    <button type="submit" className={buttonClass("primary", "h-9 px-4 text-[13px]")}>
                      Add
                    </button>
                  </form>
                  <div className="-mt-1 flex items-center justify-between">
                    {raw}
                    {ignoreForm}
                  </div>
                </Card>
              );
            })
          )}
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3">
          <SetupCard hasKey={Boolean(me?.smsKeyHash)} endpoint={endpoint} />
          <PasteBox />
        </div>
      </div>
    </div>
  );
}
