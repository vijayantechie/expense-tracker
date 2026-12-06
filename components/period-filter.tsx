import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { PERIODS, type Period } from "@/lib/date-range";
import { cn } from "@/components/ui";

/**
 * Week / Month / Year / Custom buttons. Works with plain links and a GET form,
 * so the chosen period lives in the URL (?period=week) and survives refreshes.
 */
export function PeriodFilter({
  basePath,
  period,
  label,
  from,
  to,
  keep = {},
}: {
  basePath: string;
  period: Period;
  label: string;
  from?: string;
  to?: string;
  keep?: Record<string, string | undefined>;
}) {
  const href = (p: Period) => {
    const params = new URLSearchParams();
    Object.entries(keep).forEach(([k, v]) => v && params.set(k, v));
    params.set("period", p);
    return `${basePath}?${params}`;
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      {/* Phones: 4 equal buttons with short labels on one line. Wider screens: full labels. */}
      <div
        role="group"
        aria-label="Time period"
        className="grid w-full grid-cols-4 gap-0.5 rounded-[10px] bg-neutral-100 p-1 sm:flex sm:w-auto"
      >
        {PERIODS.map((p) => (
          <Link
            key={p.value}
            href={href(p.value)}
            aria-current={period === p.value ? "true" : undefined}
            className={cn(
              "flex h-9 items-center justify-center rounded-[7px] px-2 text-[13px] font-medium whitespace-nowrap sm:px-4 sm:text-sm",
              period === p.value ? "bg-primary text-white" : "text-neutral-600 hover:text-neutral-900",
            )}
          >
            <span className="sm:hidden">{p.short}</span>
            <span className="hidden sm:inline">{p.label}</span>
          </Link>
        ))}
      </div>

      {period === "custom" ? (
        <form method="get" action={basePath} className="grid w-full grid-cols-2 items-end gap-2.5 sm:flex sm:w-auto">
          {Object.entries(keep).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
          <input type="hidden" name="period" value="custom" />
          <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">
            From
            <input type="date" name="from" defaultValue={from} className="h-10 w-full rounded-lg border border-neutral-300 px-2.5 text-sm sm:h-9" />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">
            To
            <input type="date" name="to" defaultValue={to} className="h-10 w-full rounded-lg border border-neutral-300 px-2.5 text-sm sm:h-9" />
          </label>
          <button type="submit" className="col-span-2 h-10 rounded-lg bg-primary px-4 text-sm font-medium text-white sm:h-9">
            Apply
          </button>
        </form>
      ) : (
        <span className="flex h-9 items-center gap-2 rounded-lg border border-neutral-200 px-3.5 text-sm font-medium">
          <CalendarDays size={16} aria-hidden /> {label}
        </span>
      )}
    </div>
  );
}
