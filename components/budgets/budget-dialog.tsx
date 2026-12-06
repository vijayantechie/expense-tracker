"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { deleteBudget, saveBudget } from "@/actions/budgets";
import { Modal, Switch } from "@/components/modal";
import { Button, Field, Select, buttonClass, cn } from "@/components/ui";

export type BudgetTarget = {
  categoryId: string;
  name: string;
  amount: number | null; // null = no budget yet
  alertAt: number;
  rollover: boolean;
  average: string; // formatted 3-month average spend
};

export function BudgetDialog({
  target,
  choices,
  trigger,
}: {
  target?: BudgetTarget; // edit / set for one category
  choices?: { id: string; name: string; average: string }[]; // "New budget": pick a category
  trigger: "new" | "edit" | "chip";
}) {
  const [open, setOpen] = useState(false);
  const [alertAt, setAlertAt] = useState(target?.alertAt ?? 80);
  const [rollover, setRollover] = useState(target?.rollover ?? false);
  const [picked, setPicked] = useState(choices?.[0]?.id ?? "");
  const [state, action, pending] = useActionState(saveBudget, undefined);
  const [delState, delAction, deleting] = useActionState(deleteBudget, undefined);

  useEffect(() => {
    if (state?.ok || delState?.ok) setOpen(false);
  }, [state, delState]);

  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k]?.[0] : undefined);
  const hasBudget = target?.amount != null;
  const title = !target ? "New budget" : hasBudget ? `Edit ${target.name} budget` : `Set ${target.name} budget`;
  const average = target?.average ?? choices?.find((c) => c.id === picked)?.average;

  function show() {
    setAlertAt(target?.alertAt ?? 80);
    setRollover(target?.rollover ?? false);
    setPicked(choices?.[0]?.id ?? "");
    setOpen(true);
  }

  return (
    <>
      {trigger === "new" && (
        <button type="button" onClick={show} className={buttonClass("primary")} disabled={!choices?.length}>
          <Plus size={16} aria-hidden /> New budget
        </button>
      )}
      {trigger === "edit" && (
        <button type="button" onClick={show} aria-label={`Edit ${target?.name} budget`} className={buttonClass("outline", "h-9 px-3 text-[13px]")}>
          Edit
        </button>
      )}
      {trigger === "chip" && target && (
        <button
          type="button"
          onClick={show}
          className="flex h-10 items-center gap-2 rounded-full border border-neutral-200 bg-white px-3.5 text-[13px] hover:bg-neutral-50"
        >
          {target.name} <span className="font-semibold text-primary">+ Set</span>
        </button>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={title} subtitle="A monthly limit that repeats every month." width={440}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => action(fd));
          }}
          className="flex flex-col gap-4"
        >
          <input type="hidden" name="alertAt" value={alertAt} />
          {target ? (
            <input type="hidden" name="categoryId" value={target.categoryId} />
          ) : (
            <Field label="Category" error={err("categoryId")}>
              <Select name="categoryId" value={picked} onChange={(e) => setPicked(e.target.value)}>
                {choices?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <Field label="Monthly limit" error={err("amount")} hint={average ? `You spent ${average} a month on average over the last 3 months.` : undefined}>
            <div className="flex h-13 items-center rounded-lg border border-neutral-300 px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
              <span className="mr-1.5 text-xl text-neutral-500">₹</span>
              <input
                name="amount"
                inputMode="decimal"
                placeholder="0"
                defaultValue={target?.amount != null ? String(target.amount) : ""}
                className="min-w-0 flex-1 bg-transparent text-2xl font-semibold outline-none"
              />
            </div>
          </Field>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Alert me when I reach</span>
            <div role="radiogroup" aria-label="Alert threshold" className="grid grid-cols-3 gap-2">
              {[80, 90, 100].map((v) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={alertAt === v}
                  onClick={() => setAlertAt(v)}
                  className={cn(
                    "h-10 rounded-lg border-[1.5px] text-sm font-medium",
                    alertAt === v ? "border-primary bg-primary/10 text-primary" : "border-neutral-200 text-neutral-600",
                  )}
                >
                  {v}%
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 p-3">
            <div>
              <div className="text-sm font-medium">Carry over unused amount</div>
              <div className="text-xs text-neutral-500">Money left this month is added to next month</div>
            </div>
            <Switch name="rollover" checked={rollover} onChange={setRollover} label="Carry over unused amount" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {hasBudget && target ? (
              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  if (!confirm(`Remove the ${target.name} budget?`)) return;
                  const fd = new FormData();
                  fd.set("categoryId", target.categoryId);
                  startTransition(() => delAction(fd));
                }}
                className="h-11 px-1 text-sm font-medium text-red-600 hover:underline"
              >
                Remove budget
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2.5">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} className="h-11">
                Cancel
              </Button>
              <Button type="submit" disabled={pending} className="h-11 font-semibold">
                {pending ? "Saving…" : "Save budget"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </>
  );
}
