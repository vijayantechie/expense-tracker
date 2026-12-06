import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getDateRange, parsePeriod } from "@/lib/date-range";
import { toDateInput } from "@/lib/format";

/** Escapes one CSV cell. Also stops spreadsheet formula injection (=, +, -, @ at the start). */
function cell(value: string | number | null | undefined) {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s) && typeof value === "string") s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// GET /api/export?period=month  |  ?period=custom&from=2026-12-01&to=2026-12-06  |  ?period=all
export async function GET(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return new Response("Not signed in", { status: 401 });

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { weekStartsOn: true, currency: true } });
  const url = new URL(req.url);
  const period = parsePeriod(url.searchParams.get("period") ?? undefined);
  const range = getDateRange(
    period,
    url.searchParams.get("from") ?? undefined,
    url.searchParams.get("to") ?? undefined,
    user?.weekStartsOn === 0 ? 0 : 1,
  );

  const all = url.searchParams.get("period") === "all";
  const rows = await prisma.transaction.findMany({
    where: { userId, ...(all ? {} : { date: { gte: range.start, lte: range.end } }) },
    include: { category: true, wallet: true },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
  });

  const lines = [
    ["Date", "Type", "Category", "Amount", "Currency", "Account", "Payment method", "Note"].join(","),
    ...rows.map((t) =>
      [
        cell(toDateInput(t.date)),
        cell(t.type === "INCOME" ? "Income" : "Expense"),
        cell(t.category.name),
        cell((t.type === "INCOME" ? 1 : -1) * Number(t.amount)), // expenses as negative numbers
        cell(user?.currency ?? "INR"),
        cell(t.wallet?.name),
        cell(t.paymentMethod),
        cell(t.note),
      ].join(","),
    ),
  ];

  const filename = all
    ? `expenses-all-${toDateInput(new Date())}.csv`
    : `expenses-${toDateInput(range.start)}-to-${toDateInput(range.end)}.csv`;
  // The BOM makes Excel open the file as UTF-8, so ₹ and other symbols show correctly.
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
