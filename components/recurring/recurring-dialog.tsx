"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { saveRecurring } from "@/actions/recurring";
import { Modal } from "@/components/modal";
import { Button, Field, Input, Select, buttonClass, cn } from "@/components/ui";

type Freq = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
type Mode = "AUTO" | "REMIND";
type TxnType = "INCOME" | "EXPENSE";

export type RecurringValue = {
  id: string;
  name: string;
  type: TxnType;
  amount: number;
  categoryId: string;
  walletId: string | null;
  frequency: Freq;
  nextDate: string;
  endDate: string | null;
  mode: Mode;
};

export function RecurringDialog({
  initial,
  categories,
  wallets,
  trigger,
}: {
  initial?: RecurringValue;
  categories: { id: string; name: string; type: TxnType }[];
  wallets: { id: string; name: string; isDefault: boolean }[];
  trigger: "button" | "edit";
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<TxnType>(initial?.type ?? "EXPENSE");
  const [frequency, setFrequency] = useState<Freq>(initial?.frequency ?? "MONTHLY");
  const [mode, setMode] = useState<Mode>(initial?.mode ?? "AUTO");
  const [hasEnd, setHasEnd] = useState(Boolean(initial?.endDate));
  const [state, action, pending] = useActionState(saveRecurring, undefined);

  useEffect(() => {
    if (state?.ok) setOpen(false);
  }, [state]);

  function show() {
    setType(initial?.type ?? "EXPENSE");
    setFrequency(initial?.frequency ?? "MONTHLY");
    setMode(initial?.mode ?? "AUTO");
    setHasEnd(Boolean(initial?.endDate));
    setOpen(true);
  }

  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k]?.[0] : undefined);
  const defaultWallet = initial?.walletId ?? wallets.find((w) => w.isDefault)?.id ?? wallets[0]?.id ?? "";
  const chip = (on: boolean) =>
    cn("h-10 rounded-lg border-[1.5px] text-sm font-medium", on ? "border-primary bg-primary/10 text-primary" : "border-neutral-200 text-neutral-600");

  return (
    <>
      {trigger === "button" ? (
        <button type="button" onClick={show} className={buttonClass("primary")}>
          <Plus size={16} aria-hidden /> New recurring
        </button>
      ) : (
        <button type="button" onClick={show} aria-label={`Edit ${initial?.name}`} className="flex h-8 w-8 items-center justify-center rounded-md text-neutral-600 hover:bg-neutral-100">
          <Pencil size={15} aria-hidden />
        </button>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={initial ? "Edit recurring" : "New recurring"} subtitle="Set it once, and it repeats on schedule." width={520}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => action(fd));
          }}
          className="flex flex-col gap-4"
        >
          {initial && <input type="hidden" name="id" value={initial.id} />}
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="frequency" value={frequency} />
          <input type="hidden" name="mode" value={mode} />
          {state && !state.ok && state.error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {state.error}
            </p>
          )}

          <div role="group" aria-label="Type" className="grid grid-cols-2 rounded-xl bg-neutral-100 p-1">
            {(["EXPENSE", "INCOME"] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={type === t}
                onClick={() => setType(t)}
                className={cn(
                  "h-10 rounded-lg text-sm font-medium",
                  type === t ? "bg-white shadow-sm" : "text-neutral-600",
                  type === t && (t === "EXPENSE" ? "text-expense" : "text-income"),
                )}
              >
                {t === "EXPENSE" ? "Payment" : "Income"}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Name" error={err("name")}>
              <Input name="name" defaultValue={initial?.name} placeholder="e.g. Internet bill" maxLength={60} />
            </Field>
            <Field label="Amount" error={err("amount")}>
              <Input name="amount" inputMode="decimal" defaultValue={initial ? String(initial.amount) : ""} placeholder="799" />
            </Field>
            <Field label="Category" error={err("categoryId")}>
              <Select key={type} name="categoryId" defaultValue={initial?.type === type ? initial.categoryId : ""}>
                <option value="" disabled>
                  Choose…
                </option>
                {categories
                  .filter((c) => c.type === type)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label="Account" error={err("walletId")}>
              <Select name="walletId" defaultValue={defaultWallet}>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Repeats</span>
            <div role="radiogroup" aria-label="Repeats" className="grid grid-cols-4 gap-2">
              {(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"] as const).map((f) => (
                <button key={f} type="button" role="radio" aria-checked={frequency === f} onClick={() => setFrequency(f)} className={chip(frequency === f)}>
                  {f[0] + f.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label={initial ? "Next date" : "First date"} error={err("nextDate")}>
              <Input name="nextDate" type="date" defaultValue={initial?.nextDate ?? new Date().toLocaleDateString("en-CA")} />
            </Field>
            <Field label="Ends" error={err("endDate")}>
              <div className="flex flex-col gap-2">
                <Select value={hasEnd ? "date" : "never"} onChange={(e) => setHasEnd(e.target.value === "date")} aria-label="Ends">
                  <option value="never">Never</option>
                  <option value="date">On a date</option>
                </Select>
                {hasEnd && <Input name="endDate" type="date" defaultValue={initial?.endDate ?? ""} aria-label="End date" />}
              </div>
            </Field>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">When it&apos;s due</span>
            <div role="radiogroup" aria-label="When it's due" className="grid grid-cols-2 gap-2">
              {(
                [
                  ["AUTO", "Add automatically", "Recorded on the date"],
                  ["REMIND", "Just remind me", "You add it once paid"],
                ] as const
              ).map(([m, title, note]) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={cn(
                    "flex flex-col items-start gap-0.5 rounded-xl border-[1.5px] px-3 py-2.5 text-left",
                    mode === m ? "border-primary bg-primary/10 text-primary" : "border-neutral-200",
                  )}
                >
                  <span className="text-sm font-semibold">{title}</span>
                  <span className="text-xs text-neutral-500">{note}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2.5">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="h-11">
              Cancel
            </Button>
            <Button type="submit" disabled={pending} className="h-11 font-semibold">
              {pending ? "Saving…" : "Save recurring"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
