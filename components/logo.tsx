import { Wallet } from "lucide-react";

export function Logo({ subtitle }: { subtitle?: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-primary text-white shadow-md shadow-primary/30">
        <Wallet size={20} aria-hidden />
      </span>
      <div className="sidebar-label flex flex-col leading-tight whitespace-nowrap">
        <strong className="text-[15px] tracking-tight">Expense Tracker</strong>
        {subtitle && <span className="text-xs text-neutral-500">{subtitle}</span>}
      </div>
    </div>
  );
}
