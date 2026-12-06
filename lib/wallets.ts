import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/format";

/**
 * Balance of each wallet, worked out from its history:
 * income − expenses + transfers in − transfers out.
 * Nothing is stored, so a balance can never drift out of sync.
 */
export async function getWalletBalances(userId: string) {
  const [txns, outs, ins] = await Promise.all([
    prisma.transaction.groupBy({ by: ["walletId", "type"], where: { userId }, _sum: { amount: true } }),
    prisma.transfer.groupBy({ by: ["fromId"], where: { userId }, _sum: { amount: true } }),
    prisma.transfer.groupBy({ by: ["toId"], where: { userId }, _sum: { amount: true } }),
  ]);

  const balances = new Map<string, number>();
  const add = (id: string, v: number) => balances.set(id, (balances.get(id) ?? 0) + v);
  let unassigned = 0; // transactions saved without an account

  for (const t of txns) {
    const v = toNumber(t._sum.amount) * (t.type === "INCOME" ? 1 : -1);
    if (t.walletId) add(t.walletId, v);
    else unassigned += v;
  }
  for (const o of outs) add(o.fromId, -toNumber(o._sum.amount));
  for (const i of ins) add(i.toId, toNumber(i._sum.amount));

  return { balances, unassigned };
}
