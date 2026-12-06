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
      <div role="group" aria-label="Time period" className="flex flex-wrap gap-0.5 rounded-[10px] bg-neutral-100 p-1">
        {PERIODS.map((p) => (
          <Link
            key={p.value}
            href={href(p.value)}
            aria-current={period === p.value ? "true" : undefined}
            className={cn(
              "flex h-9 items-center rounded-[7px] px-4 text-sm font-medium",
              period === p.value ? "bg-primary text-white" : "text-neutral-600 hover:text-neutral-900",
            )}
          >
            {p.label}
          </Link>
        ))}
      </div>

      {period === "custom" ? (
        <form method="get" action={basePath} className="flex flex-wrap items-end gap-2.5">
          {Object.entries(keep).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
          <input type="hidden" name="period" value="custom" />
          <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">
            From
            <input type="date" name="from" defaultValue={from} className="h-9 rounded-lg border border-neutral-300 px-2.5 text-sm" />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">
            To
            <input type="date" name="to" defaultValue={to} className="h-9 rounded-lg border border-neutral-300 px-2.5 text-sm" />
          </label>
          <button type="submit" className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-white">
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
