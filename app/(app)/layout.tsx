import Link from "next/link";
import { cookies } from "next/headers";
import { Plus } from "lucide-react";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { processDueRecurring } from "@/lib/recurring-runner";
import { formatDistanceToNow } from "date-fns";
import { AppHeader } from "@/components/app/app-header";
import { BottomNav, NavLinks } from "@/components/app/nav";
import { SidebarTooltip } from "@/components/app/sidebar-tooltip";
import { Toaster } from "@/components/toast";
import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui";
import { LockGate } from "@/components/app-lock/lock-gate";
import { lockBootScript } from "@/lib/app-lock";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // Desktop sidebar: expanded or collapsed to icons (remembered in a cookie, so the page never jumps on load)
  const collapsed = (await cookies()).get("sidebar")?.value === "collapsed";
  // Add any recurring items that became due since the last visit (the daily cron does this too).
  await processDueRecurring(user.id).catch(() => undefined);
  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 8,
  });
  const unread = await prisma.notification.count({ where: { userId: user.id, read: false } });

  return (
    <>
      {/* Hides the app before it paints when the app lock should be shown */}
      <script dangerouslySetInnerHTML={{ __html: lockBootScript(user.id) }} />
      <LockGate userId={user.id}>
        <div id="app-shell" data-sidebar={collapsed ? "collapsed" : "expanded"} className="flex min-h-screen">
          <aside className="sidebar-aside sticky top-0 hidden print:hidden h-screen w-60 shrink-0 flex-col gap-5 overflow-hidden border-r border-neutral-200 bg-neutral-50 px-3 py-4 transition-[width,padding] duration-200 md:flex">
            <div className="sidebar-logo px-2">
              <Logo subtitle="Personal finance" />
            </div>
            <Link href="/transactions?new=1" data-tip="Add Transaction" aria-label="Add Transaction" className={buttonClass("primary", "sidebar-item h-11 w-full")}>
              <Plus size={16} className="shrink-0" aria-hidden /> <span className="sidebar-label">Add Transaction</span>
            </Link>
            <NavLinks />
          </aside>

          <div className="flex min-w-0 flex-1 flex-col">
            <AppHeader
              user={{ id: user.id, name: user.name, email: user.email }}
              unread={unread}
              notifications={notifications.map((n) => ({
                id: n.id,
                text: n.text,
                read: n.read,
                ago: formatDistanceToNow(n.createdAt, { addSuffix: true }),
              }))}
            />
            <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pt-4 pb-28 md:px-6 md:pt-6 md:pb-10">{children}</main>
          </div>

          <BottomNav />
          <SidebarTooltip />
          <Toaster />
        </div>
      </LockGate>
    </>
  );
}
