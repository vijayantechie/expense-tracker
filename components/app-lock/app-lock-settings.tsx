"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CircleCheck, Fingerprint, Lock } from "lucide-react";
import {
  PIN_LENGTH,
  biometricAvailable,
  checkPin,
  clearLock,
  markUnlocked,
  readLock,
  registerBiometric,
  setPin,
  updateLock,
  type LockData,
} from "@/lib/app-lock";
import { Switch } from "@/components/modal";
import { Button, Card, Field, Input, Select, buttonClass } from "@/components/ui";

const pinOk = (v: string) => new RegExp(`^\\d{${PIN_LENGTH}}$`).test(v);

function PinInput(props: { name: string; label: string; error?: string }) {
  return (
    <Field label={props.label} error={props.error}>
      <Input
        name={props.name}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={PIN_LENGTH}
        pattern={`\\d{${PIN_LENGTH}}`}
        placeholder="••••"
        className="tracking-[0.4em]"
      />
    </Field>
  );
}

export function AppLockSettings({ userId, email }: { userId: string; email: string }) {
  const [data, setData] = useState<LockData | null>(null);
  const [ready, setReady] = useState(false);
  const [bioOk, setBioOk] = useState(false);
  const [mode, setMode] = useState<"idle" | "setup" | "change" | "off">("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  const refresh = () => setData(readLock(userId));
  useEffect(() => {
    refresh();
    setReady(true);
    void biometricAvailable().then(setBioOk);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const done = (text: string) => {
    refresh();
    setMode("idle");
    setErrors({});
    setMessage(text);
  };

  async function onSetPin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const current = String(fd.get("current") ?? "");
    const pin = String(fd.get("pin") ?? "");
    const confirmPin = String(fd.get("confirm") ?? "");
    const errs: Record<string, string> = {};
    if (mode === "change" && !(await checkPin(userId, current))) errs.current = "That's not your current PIN";
    if (!pinOk(pin)) errs.pin = `Use exactly ${PIN_LENGTH} numbers`;
    else if (pin !== confirmPin) errs.confirm = "PINs don't match";
    if (Object.keys(errs).length) return setErrors(errs);
    await setPin(userId, pin);
    markUnlocked(userId);
    done(mode === "change" ? "PIN changed." : "App lock is on.");
  }

  async function onTurnOff(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const current = String(new FormData(e.currentTarget).get("current") ?? "");
    if (!(await checkPin(userId, current))) return setErrors({ current: "That's not your PIN" });
    clearLock(userId);
    done("App lock is off.");
  }

  async function toggleBio(on: boolean) {
    setMessage("");
    if (!on) {
      updateLock(userId, { bio: undefined });
      return done("Fingerprint / face unlock turned off.");
    }
    try {
      await registerBiometric(userId, email);
      done("Fingerprint / face unlock is on.");
    } catch {
      setErrors({ bio: "Couldn't set it up. Make sure a fingerprint or face is saved in your device settings, then try again." });
    }
  }

  if (!ready) return null;

  return (
    <Card className="flex flex-col gap-5 p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-primary/10 text-primary">
          <Lock size={18} aria-hidden />
        </span>
        <div className="flex-1">
          <h2 className="text-[17px] font-semibold">App lock</h2>
          <p className="mt-1 text-[13px] text-neutral-500">
            Ask for a {PIN_LENGTH}-digit PIN{bioOk ? " or your fingerprint / face" : ""} when the app opens. Saved on this device only, so set it
            on each phone or computer you use.
          </p>
        </div>
        {data && <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-700">On</span>}
      </div>

      {message && (
        <p role="status" className="flex items-center gap-1.5 text-sm text-green-700">
          <CircleCheck size={16} aria-hidden /> {message}
        </p>
      )}

      {!data && mode === "idle" && (
        <div>
          <Button onClick={() => setMode("setup")} className="h-11 font-semibold">
            Turn on app lock
          </Button>
        </div>
      )}

      {(mode === "setup" || mode === "change") && (
        <form onSubmit={onSetPin} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {mode === "change" && <PinInput name="current" label="Current PIN" error={errors.current} />}
            <PinInput name="pin" label={mode === "change" ? "New PIN" : `Choose a ${PIN_LENGTH}-digit PIN`} error={errors.pin} />
            <PinInput name="confirm" label="Type it again" error={errors.confirm} />
          </div>
          <div className="flex gap-2.5">
            <Button type="button" variant="outline" onClick={() => setMode("idle")} className="h-11">
              Cancel
            </Button>
            <Button type="submit" className="h-11 font-semibold">
              {mode === "change" ? "Change PIN" : "Save PIN"}
            </Button>
          </div>
        </form>
      )}

      {data && mode === "idle" && (
        <div className="flex flex-col">
          <div className="flex items-center gap-4 border-b border-neutral-100 pb-3.5">
            <Fingerprint size={20} className="shrink-0 text-neutral-500" aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="font-medium">Fingerprint / face unlock</div>
              <div className="mt-0.5 text-[13px] text-neutral-500">
                {bioOk ? "Unlock without typing your PIN" : "Not available on this device or browser"}
              </div>
              {errors.bio && <div className="mt-1 text-xs text-red-700">{errors.bio}</div>}
            </div>
            {bioOk && <Switch checked={Boolean(data.bio)} onChange={(v) => void toggleBio(v)} label="Fingerprint or face unlock" />}
          </div>

          <div className="flex flex-wrap items-center gap-4 border-b border-neutral-100 py-3.5">
            <div className="min-w-[200px] flex-1">
              <div className="font-medium">Lock after</div>
              <div className="mt-0.5 text-[13px] text-neutral-500">How long the app can be in the background before asking again</div>
            </div>
            <Select
              aria-label="Lock after"
              value={String(data.timeout)}
              onChange={(e) => {
                updateLock(userId, { timeout: Number(e.target.value) });
                done("Saved.");
              }}
              className="w-44"
            >
              <option value="0">Immediately</option>
              <option value="1">1 minute</option>
              <option value="5">5 minutes</option>
              <option value="15">15 minutes</option>
              <option value="60">1 hour</option>
            </Select>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-4">
            <button type="button" onClick={() => window.dispatchEvent(new Event("app-lock:lock"))} className={buttonClass("primary", "h-11")}>
              <Lock size={16} aria-hidden /> Lock now
            </button>
            <Button variant="outline" onClick={() => { setMessage(""); setErrors({}); setMode("change"); }} className="h-11">
              Change PIN
            </Button>
            <Button variant="outline" onClick={() => { setMessage(""); setErrors({}); setMode("off"); }} className="h-11 text-red-600">
              Turn off
            </Button>
          </div>
        </div>
      )}

      {mode === "off" && (
        <form onSubmit={onTurnOff} className="flex flex-col gap-4">
          <div className="max-w-[240px]">
            <PinInput name="current" label="Enter your PIN to turn off" error={errors.current} />
          </div>
          <div className="flex gap-2.5">
            <Button type="button" variant="outline" onClick={() => setMode("idle")} className="h-11">
              Cancel
            </Button>
            <Button type="submit" variant="danger" className="h-11 font-semibold">
              Turn off app lock
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
