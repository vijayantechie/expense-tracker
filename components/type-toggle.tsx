"use client";

import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { cn } from "@/components/ui";

type TxnType = "INCOME" | "EXPENSE";

/**
 * Expense / Income switch used in the Add transaction panel and the Recurring dialog.
 * The chosen side gets a coloured outline and fill: red for money out, green for money in.
 */
export function TypeToggle({
  value,
  onChange,
  expenseLabel = "Expense",
  incomeLabel = "Income",
  label = "Transaction type",
}: {
  value: TxnType;
  onChange: (v: TxnType) => void;
  expenseLabel?: string;
  incomeLabel?: string;
  label?: string;
}) {
  const options = [
    { v: "EXPENSE" as const, text: expenseLabel, hint: "Money out", Icon: ArrowUpRight },
    { v: "INCOME" as const, text: incomeLabel, hint: "Money in", Icon: ArrowDownLeft },
  ];
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-2.5">
      {options.map(({ v, text, hint, Icon }) => {
        const on = value === v;
        const red = v === "EXPENSE";
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(v)}
            className={cn(
              "flex h-14 items-center gap-2.5 rounded-xl border-[1.5px] px-3 text-left transition",
              on
                ? red
                  ? "border-red-500 bg-red-50 text-red-700 shadow-sm shadow-red-500/10"
                  : "border-green-600 bg-green-50 text-green-700 shadow-sm shadow-green-600/10"
                : "border-neutral-200 bg-white text-neutral-500 hover:border-neutral-300 hover:bg-neutral-50",
            )}
          >
            <span
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                on ? (red ? "bg-red-500 text-white" : "bg-green-600 text-white") : "bg-neutral-100 text-neutral-500",
              )}
            >
              <Icon size={16} strokeWidth={2.4} aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="text-sm font-semibold">{text}</span>
              <span className={cn("text-[11px]", on ? "opacity-80" : "text-neutral-400")}>{hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
