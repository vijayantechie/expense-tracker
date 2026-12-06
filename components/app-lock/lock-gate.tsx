"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Delete, Fingerprint } from "lucide-react";
import { signOutAction } from "@/actions/auth";
import {
  PIN_LENGTH,
  addFail,
  checkPin,
  clearLock,
  failCount,
  markHidden,
  markUnlocked,
  readLock,
  shouldLock,
  verifyBiometric,
} from "@/lib/app-lock";
import { Logo } from "@/components/logo";
import { cn } from "@/components/ui";

const MAX_TRIES = 5;
const WAIT_SECONDS = 30;

/** Wraps the signed-in app. Shows the PIN / fingerprint screen whenever the app should be locked. */
export function LockGate({ userId, children }: { userId: string; children: ReactNode }) {
  const [locked, setLocked] = useState(false);

  const lock = useCallback(() => {
    if (!readLock(userId)) return;
    document.documentElement.setAttribute("data-locked", "1");
    setLocked(true);
  }, [userId]);

  const unlock = useCallback(() => {
    markUnlocked(userId);
    document.documentElement.removeAttribute("data-locked");
    setLocked(false);
  }, [userId]);

  useEffect(() => {
    // The inline script in the layout may already have marked the page as locked.
    if (document.documentElement.hasAttribute("data-locked") || shouldLock(userId)) lock();
    else if (readLock(userId)) markUnlocked(userId);

    const onVisibility = () => {
      if (document.visibilityState === "hidden") markHidden(userId);
      else if (shouldLock(userId)) lock();
    };
    const onPageHide = () => markHidden(userId);
    const onLockNow = () => lock();
    const onChanged = () => {
      if (!readLock(userId)) {
        document.documentElement.removeAttribute("data-locked");
        setLocked(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("app-lock:lock", onLockNow);
    window.addEventListener("app-lock:changed", onChanged);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("app-lock:lock", onLockNow);
      window.removeEventListener("app-lock:changed", onChanged);
    };
  }, [userId, lock]);

  return (
    <>
      <div className="app-content" aria-hidden={locked || undefined} inert={locked || undefined}>
        {children}
      </div>
      {locked && <LockScreen userId={userId} onUnlock={unlock} />}
    </>
  );
}

function LockScreen({ userId, onUnlock }: { userId: string; onUnlock: () => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [shake, setShake] = useState(false);
  const [checking, setChecking] = useState(false);
  const [waitUntil, setWaitUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const hasBio = Boolean(readLock(userId)?.bio);
  const askedBio = useRef(false);
  const waiting = waitUntil > now;

  const tryBiometric = useCallback(async () => {
    if (await verifyBiometric(userId)) onUnlock();
  }, [userId, onUnlock]);

  // Offer fingerprint / face straight away
  useEffect(() => {
    if (hasBio && !askedBio.current) {
      askedBio.current = true;
      void tryBiometric();
    }
  }, [hasBio, tryBiometric]);

  // Countdown after too many wrong PINs
  useEffect(() => {
    if (failCount(userId) >= MAX_TRIES && !waitUntil) setWaitUntil(Date.now() + WAIT_SECONDS * 1000);
  }, [userId, waitUntil]);
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [waiting]);

  const submit = useCallback(
    async (value: string) => {
      setChecking(true);
      const ok = await checkPin(userId, value);
      setChecking(false);
      if (ok) return onUnlock();
      const fails = addFail(userId);
      setPin("");
      setShake(true);
      setTimeout(() => setShake(false), 400);
      if (fails % MAX_TRIES === 0) {
        setWaitUntil(Date.now() + WAIT_SECONDS * 1000);
        setNow(Date.now());
        setError(`Too many wrong tries. Wait ${WAIT_SECONDS} seconds.`);
      } else {
        setError(`Wrong PIN. ${MAX_TRIES - (fails % MAX_TRIES)} tries left.`);
      }
    },
    [userId, onUnlock],
  );

  const press = useCallback(
    (digit: string) => {
      if (checking || waiting || pin.length >= PIN_LENGTH) return;
      setError("");
      const next = pin + digit;
      setPin(next);
      if (next.length === PIN_LENGTH) void submit(next);
    },
    [checking, waiting, pin, submit],
  );

  // Typing on a keyboard works too
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") setPin((p) => p.slice(0, -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press]);

  const secondsLeft = Math.max(0, Math.ceil((waitUntil - now) / 1000));
  const key = "flex h-16 w-16 items-center justify-center rounded-full text-2xl font-medium transition active:scale-95";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="App locked"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-7 overflow-y-auto bg-[#f6f5fa] px-6 py-10"
    >
      <Logo />
      <div className="flex flex-col items-center gap-4">
        <p className="text-base font-semibold">{waiting ? `Try again in ${secondsLeft}s` : "Enter your PIN"}</p>
        <div className={cn("flex gap-4", shake && "animate-[lockshake_0.4s]")} aria-label={`${pin.length} of ${PIN_LENGTH} digits entered`}>
          {Array.from({ length: PIN_LENGTH }, (_, i) => (
            <span
              key={i}
              className={cn("h-3.5 w-3.5 rounded-full border-2 border-primary transition", i < pin.length ? "bg-primary" : "bg-transparent")}
            />
          ))}
        </div>
        <p role="alert" className="h-5 text-sm text-red-700">
          {error}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-x-6 gap-y-4">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" onClick={() => press(d)} disabled={waiting} className={cn(key, "bg-white shadow-sm hover:bg-neutral-50 disabled:opacity-40")}>
            {d}
          </button>
        ))}
        {hasBio ? (
          <button type="button" onClick={() => void tryBiometric()} aria-label="Unlock with fingerprint or face" className={cn(key, "text-primary hover:bg-primary/10")}>
            <Fingerprint size={30} aria-hidden />
          </button>
        ) : (
          <span />
        )}
        <button type="button" onClick={() => press("0")} disabled={waiting} className={cn(key, "bg-white shadow-sm hover:bg-neutral-50 disabled:opacity-40")}>
          0
        </button>
        <button type="button" onClick={() => setPin((p) => p.slice(0, -1))} aria-label="Delete last digit" className={cn(key, "text-neutral-600 hover:bg-neutral-200/60")}>
          <Delete size={26} aria-hidden />
        </button>
      </div>

      <form
        action={signOutAction}
        onSubmit={(e) => {
          if (!confirm("Forgot your PIN? You'll sign in again with your password, and the app lock on this device will be turned off.")) {
            e.preventDefault();
            return;
          }
          clearLock(userId);
        }}
      >
        <button type="submit" className="text-sm font-medium text-primary hover:underline">
          Forgot PIN? Sign in again
        </button>
      </form>
    </div>
  );
}
