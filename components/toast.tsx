"use client";

import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import { cn } from "@/components/ui";

type Kind = "success" | "error";
type Toast = { id: number; message: string; kind: Kind };

const EVENT = "app-toast";

/** Show a short message at the bottom of the screen. Usable from any client component. */
export function toast(message: string, kind: Kind = "success") {
  window.dispatchEvent(new CustomEvent<Omit<Toast, "id">>(EVENT, { detail: { message, kind } }));
}

/** Put once in the app layout. Shows toasts for 3.5 seconds (errors for 6). */
export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    let next = 1;
    const onToast = (e: Event) => {
      const { message, kind } = (e as CustomEvent<Omit<Toast, "id">>).detail;
      const id = next++;
      setToasts((t) => [...t.slice(-2), { id, message, kind }]); // at most 3 on screen
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 6000 : 3500);
    };
    window.addEventListener(EVENT, onToast);
    return () => window.removeEventListener(EVENT, onToast);
  }, []);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex flex-col items-center gap-2 px-4 md:inset-x-auto md:right-6 md:bottom-6 md:items-end print:hidden"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.kind === "error" ? "alert" : "status"}
          className={cn(
            "pointer-events-auto flex w-full max-w-sm animate-[toastin_0.2s_ease-out] items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-lg",
            t.kind === "error" ? "bg-red-600 text-white" : "bg-neutral-900 text-white",
          )}
        >
          {t.kind === "error" ? (
            <CircleAlert size={18} className="shrink-0" aria-hidden />
          ) : (
            <CircleCheck size={18} className="shrink-0 text-green-400" aria-hidden />
          )}
          <span className="flex-1">{t.message}</span>
          <button
            type="button"
            onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))}
            aria-label="Dismiss"
            className="-mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md opacity-70 hover:bg-white/10 hover:opacity-100"
          >
            <X size={15} aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}
