"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { MoreHorizontal, Plus } from "lucide-react";
import { removeWallet, saveWallet } from "@/actions/wallets";
import { Modal } from "@/components/modal";
import { Button, Field, Input, buttonClass, cn } from "@/components/ui";

type WalletType = "BANK" | "CASH" | "WALLET" | "CARD";
export type WalletValue = {
  id: string;
  name: string;
  type: WalletType;
  last4: string | null;
  creditLimit: number | null;
  dueDay: number | null;
};

const TYPES: { value: WalletType; label: string }[] = [
  { value: "BANK", label: "Bank" },
  { value: "CASH", label: "Cash" },
  { value: "WALLET", label: "Wallet" },
  { value: "CARD", label: "Credit card" },
];

export function WalletDialog({ initial, trigger }: { initial?: WalletValue; trigger: "button" | "card" | "edit" }) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<WalletType>(initial?.type ?? "BANK");
  const [state, action, pending] = useActionState(saveWallet, undefined);
  const [delState, delAction, removing] = useActionState(removeWallet, undefined);

  useEffect(() => {
    if (state?.ok || delState?.ok) setOpen(false);
  }, [state, delState]);

  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k]?.[0] : undefined);
  const error = (state && !state.ok && state.error) || (delState && !delState.ok && delState.error) || undefined;

  function show() {
    setType(initial?.type ?? "BANK");
    setOpen(true);
  }

  return (
    <>
      {trigger === "button" && (
        <button type="button" onClick={show} className={buttonClass("primary")}>
          <Plus size={16} aria-hidden /> Add account
        </button>
      )}
      {trigger === "card" && (
        <button
          type="button"
          onClick={show}
          className="flex min-h-[150px] flex-col items-center justify-center gap-1.5 rounded-[14px] border-[1.5px] border-dashed border-neutral-300 bg-neutral-50 font-medium text-neutral-600 hover:bg-neutral-100"
        >
          <Plus size={22} aria-hidden /> Add account
          <span className="text-xs font-normal text-neutral-500">Bank, cash, wallet or card</span>
        </button>
      )}
      {trigger === "edit" && (
        <button
          type="button"
          onClick={show}
          aria-label={`Edit ${initial?.name}`}
          className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-black/10"
        >
          <MoreHorizontal size={18} aria-hidden />
        </button>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={initial ? "Edit account" : "Add account"} subtitle="Where you keep money: a bank account, cash, a wallet app or a card." width={460}>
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
          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          )}

          <div role="radiogroup" aria-label="Account type" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={type === t.value}
                onClick={() => setType(t.value)}
                className={cn(
                  "h-10 rounded-lg border-[1.5px] text-sm font-medium",
                  type === t.value ? "border-primary bg-primary/10 text-primary" : "border-neutral-200 text-neutral-600",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_140px]">
            <Field label="Name" error={err("name")}>
              <Input name="name" defaultValue={initial?.name} placeholder="e.g. Salary account" maxLength={40} />
            </Field>
            <Field label={<>Last 4 digits <span className="font-normal text-neutral-500">(opt.)</span></>} error={err("last4")}>
              <Input name="last4" defaultValue={initial?.last4 ?? ""} inputMode="numeric" maxLength={4} placeholder="4821" />
            </Field>
          </div>

          {type === "CARD" && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Credit limit" error={err("creditLimit")}>
                <Input name="creditLimit" inputMode="decimal" defaultValue={initial?.creditLimit ?? ""} placeholder="20,000" />
              </Field>
              <Field label="Bill due day" error={err("dueDay")} hint="Day of the month, 1–31">
                <Input name="dueDay" type="number" min={1} max={31} defaultValue={initial?.dueDay ?? ""} placeholder="15" />
              </Field>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {initial ? (
              <button
                type="button"
                disabled={removing}
                onClick={() => {
                  if (!confirm(`Remove "${initial.name}"? If it has history it's hidden instead, so old reports stay correct.`)) return;
                  const fd = new FormData();
                  fd.set("id", initial.id);
                  startTransition(() => delAction(fd));
                }}
                className="h-11 px-1 text-sm font-medium text-red-600 hover:underline"
              >
                Remove account
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2.5">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} className="h-11">
                Cancel
              </Button>
              <Button type="submit" disabled={pending} className="h-11 font-semibold">
                {pending ? "Saving…" : initial ? "Save changes" : "Add account"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </>
  );
}
