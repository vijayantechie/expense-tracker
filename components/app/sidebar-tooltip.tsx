"use client";

import { useEffect, useState } from "react";

/**
 * Tooltips for the collapsed desktop sidebar. Any element inside the sidebar with
 * data-tip="Dashboard" shows a dark label to its right on hover or keyboard focus,
 * but only while the sidebar is collapsed to icons.
 * Rendered with position: fixed, so the sidebar's edge never cuts it off.
 */
export function SidebarTooltip() {
  const [tip, setTip] = useState<{ text: string; top: number; left: number } | null>(null);

  useEffect(() => {
    const collapsed = () => document.getElementById("app-shell")?.dataset.sidebar === "collapsed";
    const target = (e: Event) => (e.target as Element | null)?.closest?.(".sidebar-aside [data-tip]") as HTMLElement | null;

    const show = (e: Event) => {
      const el = target(e);
      if (!el || !collapsed() || window.innerWidth < 768) return;
      const r = el.getBoundingClientRect();
      setTip({ text: el.dataset.tip ?? "", top: r.top + r.height / 2, left: r.right + 10 });
    };
    const hide = (e: Event) => {
      const el = target(e);
      const next = (e as MouseEvent | FocusEvent).relatedTarget as Node | null;
      if (el && next && el.contains(next)) return; // still inside the same item
      setTip(null);
    };
    const clear = () => setTip(null);

    document.addEventListener("mouseover", show);
    document.addEventListener("mouseout", hide);
    document.addEventListener("focusin", show);
    document.addEventListener("focusout", hide);
    window.addEventListener("scroll", clear, true);
    window.addEventListener("resize", clear);
    // Hide when the sidebar is expanded again
    const shell = document.getElementById("app-shell");
    const observer = new MutationObserver(clear);
    if (shell) observer.observe(shell, { attributes: true, attributeFilter: ["data-sidebar"] });
    return () => {
      document.removeEventListener("mouseover", show);
      document.removeEventListener("mouseout", hide);
      document.removeEventListener("focusin", show);
      document.removeEventListener("focusout", hide);
      window.removeEventListener("scroll", clear, true);
      window.removeEventListener("resize", clear);
      observer.disconnect();
    };
  }, []);

  if (!tip) return null;
  return (
    <div
      role="tooltip"
      className="pointer-events-none fixed z-[60] -translate-y-1/2 rounded-md bg-neutral-900 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-white shadow-lg"
      style={{ top: tip.top, left: tip.left }}
    >
      <span aria-hidden className="absolute top-1/2 -left-1 h-2 w-2 -translate-y-1/2 rotate-45 bg-neutral-900" />
      {tip.text}
    </div>
  );
}
