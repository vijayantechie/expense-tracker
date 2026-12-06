import { prisma } from "@/lib/prisma";
import type { TxnType } from "@prisma/client";

export const PRIMARY_HEX = "#650086"; // lab(24 54.13 -49.44)

type Def = { name: string; type: TxnType; icon: string; color: string; isSystem?: boolean };

export const DEFAULT_CATEGORIES: Def[] = [
  { name: "Food", type: "EXPENSE", icon: "utensils", color: "#0f766e" },
  { name: "Transport", type: "EXPENSE", icon: "car", color: "#c2410c" },
  { name: "Shopping", type: "EXPENSE", icon: "shopping-bag", color: "#0369a1" },
  { name: "Bills", type: "EXPENSE", icon: "zap", color: "#525252" },
  { name: "Rent", type: "EXPENSE", icon: "house", color: PRIMARY_HEX },
  { name: "Entertainment", type: "EXPENSE", icon: "ticket", color: "#be185d" },
  { name: "Health", type: "EXPENSE", icon: "heart-pulse", color: "#be123c" },
  { name: "Education", type: "EXPENSE", icon: "book-open", color: "#a16207" },
  { name: "Other", type: "EXPENSE", icon: "circle-ellipsis", color: "#737373" },
  { name: "Salary", type: "INCOME", icon: "briefcase", color: "#15803d" },
  { name: "Freelance", type: "INCOME", icon: "laptop", color: "#0f766e" },
  { name: "Interest", type: "INCOME", icon: "coins", color: "#a16207" },
  { name: "Gift", type: "INCOME", icon: "gift", color: "#be185d" },
  { name: "Other income", type: "INCOME", icon: "circle-plus", color: "#525252" },
  { name: "Opening Balance", type: "INCOME", icon: "wallet", color: "#525252", isSystem: true },
];

/** Runs once for every new user: default categories, two wallets and the opening balance. */
export async function createDefaults(userId: string, openingBalance = 0) {
  const existing = await prisma.category.count({ where: { userId } });
  if (existing > 0) return; // already set up

  await prisma.category.createMany({
    data: DEFAULT_CATEGORIES.map((c) => ({ ...c, isSystem: c.isSystem ?? false, userId })),
  });

  const bank = await prisma.wallet.create({
    data: { userId, name: "Savings account", type: "BANK", isDefault: true },
  });
  await prisma.wallet.create({ data: { userId, name: "Cash", type: "CASH" } });

  if (openingBalance > 0) {
    const opening = await prisma.category.findFirstOrThrow({
      where: { userId, name: "Opening Balance", type: "INCOME" },
    });
    const today = new Date().toISOString().slice(0, 10);
    await prisma.transaction.create({
      data: {
        userId,
        type: "INCOME",
        amount: openingBalance,
        date: new Date(`${today}T12:00:00.000Z`),
        note: "Opening balance",
        categoryId: opening.id,
        walletId: bank.id,
      },
    });
  }
}
