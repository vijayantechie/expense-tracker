"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Bell, ChevronDown, Lock, LogOut, Menu, PanelLeft, X } from "lucide-react";
import { readLock } from "@/lib/app-lock";
import { markAllNotificationsRead } from "@/actions/notifications";
import { signOutAction } from "@/actions/auth";
import { Logo } from "@/components/logo";
import { NavLinks } from "./nav";

type User = { id: string; name: string | null; email: string };
type Note = { id: string; text: string; read: boolean; ago: string };

function initials(name: string | null, email: string) {
  const base = name?.trim() || email;
  return base
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function AppHeader({ user, unread = 0, notifications = [] }: { user: User; unread?: number; notifications?: Note[] }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);
  const [lockOn, setLockOn] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Desktop sidebar: collapse to icons / expand. Ctrl+B (⌘+B on Mac) does the same.
  const toggleSidebar = () => {
    const shell = document.getElementById("app-shell");
    if (!shell) return;
    const next = shell.dataset.sidebar === "collapsed" ? "expanded" : "collapsed";
    shell.dataset.sidebar = next;
    document.cookie = `sidebar=${next}; path=/; max-age=31536000; samesite=lax`;
    setCollapsed(next === "collapsed");
  };
  useEffect(() => {
    setCollapsed(document.getElementById("app-shell")?.dataset.sidebar === "collapsed");
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "b" && (e.ctrlKey || e.metaKey) && !e.altKey && window.innerWidth >= 768) {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Show "Lock app" in the account menu only when the app lock is set up on this device
  useEffect(() => {
    const update = () => setLockOn(Boolean(readLock(user.id)));
    update();
    window.addEventListener("app-lock:changed", update);
    return () => window.removeEventListener("app-lock:changed", update);
  }, [user.id]);
  const pathname = usePathname();

  // Close menus when the page changes
  useEffect(() => {
    setMenuOpen(false);
    setAccountOpen(false);
    setBellOpen(false);
  }, [pathname]);

  // Close the account menu on outside click
  useEffect(() => {
    if (!accountOpen && !bellOpen) return;
    const onClick = (e: MouseEvent) => {
      if (!accountRef.current?.contains(e.target as Node)) setAccountOpen(false);
      if (!bellRef.current?.contains(e.target as Node)) setBellOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [accountOpen, bellOpen]);

  return (
    <>
      <header className="print:hidden sticky top-0 z-20 flex items-center gap-3 border-b border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur md:px-6">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          title={`${collapsed ? "Expand" : "Collapse"} sidebar (Ctrl+B)`}
          className="hidden h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 hover:bg-neutral-50 md:flex"
        >
          <PanelLeft size={16} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 md:hidden"
        >
          <Menu size={16} aria-hidden />
        </button>
        <div className="md:hidden">
          <Logo />
        </div>

        <div ref={bellRef} className="relative ml-auto">
          <button
            type="button"
            onClick={() => setBellOpen((o) => !o)}
            aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
            aria-expanded={bellOpen}
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200"
          >
            <Bell size={16} aria-hidden />
            {unread > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </button>
          {bellOpen && (
            <div className="absolute right-0 mt-2 w-[320px] max-w-[calc(100vw-32px)] rounded-xl border border-neutral-200 bg-white p-2 shadow-lg">
              <div className="flex items-center justify-between px-2 py-1.5">
                <span className="text-sm font-semibold">Notifications</span>
                {unread > 0 && (
                  <form action={markAllNotificationsRead}>
                    <button type="submit" className="text-xs font-medium text-primary hover:underline">
                      Mark all read
                    </button>
                  </form>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="px-2 py-4 text-sm text-neutral-500">You&apos;re all caught up.</p>
              ) : (
                <ul className="flex max-h-80 flex-col overflow-y-auto">
                  {notifications.map((n) => (
                    <li key={n.id} className="flex gap-2.5 rounded-lg px-2 py-2 hover:bg-neutral-50">
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-primary"}`} />
                      <div className="text-[13px]">
                        <p className={n.read ? "text-neutral-600" : "font-medium"}>{n.text}</p>
                        <p className="mt-0.5 text-xs text-neutral-500">{n.ago}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div ref={accountRef} className="relative">
          <button
            type="button"
            onClick={() => setAccountOpen((o) => !o)}
            aria-label="Account menu"
            aria-expanded={accountOpen}
            className="flex h-10 items-center gap-2.5 rounded-full border border-neutral-200 py-0 pr-2.5 pl-1"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-200 text-xs font-semibold">
              {initials(user.name, user.email)}
            </span>
            <span className="hidden flex-col items-start leading-tight sm:flex">
              <span className="text-[13px] font-medium">{user.name ?? "Your account"}</span>
              <span className="text-[11px] text-neutral-500">{user.email}</span>
            </span>
            <ChevronDown size={14} className="text-neutral-500" aria-hidden />
          </button>
          {accountOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl border border-neutral-200 bg-white p-1.5 shadow-lg">
              {lockOn && (
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    window.dispatchEvent(new Event("app-lock:lock"));
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-neutral-100"
                >
                  <Lock size={16} aria-hidden /> Lock app
                </button>
              )}
              <form action={signOutAction}>
                <button
                  type="submit"
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                >
                  <LogOut size={16} aria-hidden /> Sign out
                </button>
              </form>
            </div>
          )}
        </div>
      </header>

      {menuOpen && (
        <div className="fixed inset-0 z-40 flex bg-black/35 md:hidden" onClick={() => setMenuOpen(false)}>
          <div
            role="dialog"
            aria-label="Menu"
            className="flex h-full w-[280px] max-w-[85%] flex-col gap-4 bg-white px-3 py-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-2">
              <Logo />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-neutral-100"
              >
                <X size={18} aria-hidden />
              </button>
            </div>
            <NavLinks onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
