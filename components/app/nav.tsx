"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  Landmark,
  LayoutGrid,
  LayoutDashboard,
  MessageSquareText,
  PieChart,
  Plus,
  Repeat,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/components/ui";

export const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/categories", label: "Categories", icon: LayoutGrid },
  { href: "/budgets", label: "Budgets", icon: PieChart },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/recurring", label: "Recurring", icon: Repeat },
  { href: "/accounts", label: "Accounts", icon: Landmark },
  { href: "/sms", label: "SMS import", icon: MessageSquareText },
  { href: "/settings", label: "Settings", icon: Settings },
];

function useIsActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(href + "/");
}

/** The list of 8 links, used in the desktop sidebar and the phone drawer. */
export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const isActive = useIsActive();
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5">
      <span className="sidebar-label px-2 py-1 text-xs font-medium text-neutral-500">Overview</span>
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={onNavigate}
          aria-current={isActive(href) ? "page" : undefined}
          data-tip={label}
          aria-label={label}
          className={cn(
            "sidebar-item flex min-h-9 items-center gap-2.5 rounded-md px-2 text-sm whitespace-nowrap",
            isActive(href) ? "bg-neutral-200/70 font-medium text-neutral-950" : "text-neutral-600 hover:bg-neutral-100",
          )}
        >
          <Icon size={16} className="shrink-0" aria-hidden />
          <span className="sidebar-label">{label}</span>
        </Link>
      ))}
    </nav>
  );
}

/** Phone-only bar at the bottom: Home, Activity, +, Budgets, Reports. */
export function BottomNav() {
  const isActive = useIsActive();
  const item = (href: string, label: string, Icon: LucideIcon) => (
    <Link
      href={href}
      aria-current={isActive(href) ? "page" : undefined}
      className={cn(
        "flex min-h-11 min-w-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
        isActive(href) ? "text-primary" : "text-neutral-500",
      )}
    >
      <Icon size={20} aria-hidden />
      {label}
    </Link>
  );
  return (
    <nav
      aria-label="Quick links"
      className="print:hidden fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-neutral-200 bg-white px-2 pt-1.5 pb-[max(10px,env(safe-area-inset-bottom))] md:hidden"
    >
      {item("/dashboard", "Home", LayoutDashboard)}
      {item("/transactions", "Activity", ArrowLeftRight)}
      <Link
        href="/transactions?new=1"
        aria-label="Add transaction"
        className="-mt-6 flex h-13 w-13 items-center justify-center rounded-full bg-primary text-white shadow-lg shadow-black/20"
      >
        <Plus size={22} strokeWidth={2.4} aria-hidden />
      </Link>
      {item("/budgets", "Budgets", PieChart)}
      {item("/reports", "Reports", BarChart3)}
    </nav>
  );
}
